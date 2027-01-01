import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "router"))
import mihui_server as server


NEW = {"version": "2.3", "channel": "Beta", "buildTimestamp": "2027-01-01 16:30:38 MSK"}
OLD = {"version": "2.2", "channel": "Stable"}
NAME = "2027-01-01_16-15_xkeen_v2.3"


class XkeenSettingsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name)
        self.config = self.path / "xkeen.json"
        self.original = '{\n  // custom comment\n  "xkeen": {"rci_token": "secret-token-123456", "policy": [],\n    "logging": {"mode": "syslog", "custom": true}, "backups": {"custom": 7}},\n  "other": {"enabled": true}\n}\n'
        self.config.write_text(self.original, encoding="utf-8")
        self.log = self.path / "service.log"
        self.log.write_text("hello secret-token-123456\nX-NDMA-TKN: old-secret\n", encoding="utf-8")
        for patch in (mock.patch.object(server, "get_xkeen_network_file_paths", return_value={"xkeenConfig": self.config}),
                      mock.patch.object(server, "XKEEN_SERVICE_LOG", self.log)):
            patch.start()
            self.addCleanup(patch.stop)

    def test_build_capabilities_distinguish_early_2_3(self):
        self.assertEqual(server.xkeen_settings_capabilities(OLD), {"logging": False, "backups": False})
        self.assertEqual(server.xkeen_settings_capabilities({**NEW, "buildTimestamp": "2026-12-30 01:00:00 MSK"}),
                         {"logging": False, "backups": False})
        self.assertEqual(server.xkeen_settings_capabilities({**NEW, "buildTimestamp": "2026-12-30 13:00:00 MSK"}),
                         {"logging": True, "backups": False})
        self.assertEqual(server.xkeen_settings_capabilities(NEW), {"logging": True, "backups": True})
        self.assertEqual(server.xkeen_settings_capabilities({**NEW, "buildTimestamp": ""}), {"logging": False, "backups": False})

    def test_save_settings_preserves_comments_token_and_unknown_keys(self):
        with mock.patch.object(server, "get_xkeen_version_info", return_value=NEW), \
                mock.patch.object(server, "run_component_command") as command:
            data = server.get_xkeen_settings(self.path)
            self.assertNotIn("secret-token-123456", json.dumps(data))
            self.assertNotIn("old-secret", data["log"])
            updated = server.save_xkeen_settings(self.path, {"revision": data["revision"], "logging": {
                "mode": "file", "level": "warn", "maxKb": 256}})
            self.assertEqual(updated["logging"], {"mode": "file", "level": "warn", "maxKb": 256})
            final = server.save_xkeen_settings(self.path, {"revision": updated["revision"], "maxCount": 5})
            self.assertEqual(final["maxCount"], 5)
        command.assert_not_called()
        text = self.config.read_text(encoding="utf-8")
        self.assertIn("// custom comment", text)
        actual = json.loads(server.strip_json_comments(text))
        self.assertEqual(actual["other"], {"enabled": True})
        self.assertEqual(actual["xkeen"]["rci_token"], "secret-token-123456")
        self.assertEqual(actual["xkeen"]["policy"], [])
        self.assertEqual(actual["xkeen"]["logging"]["custom"], True)
        self.assertEqual(actual["xkeen"]["backups"], {"custom": 7, "max_count": 5})

    def test_old_build_rejects_writes_and_does_not_read_log(self):
        revision = hashlib.sha256(self.original.encode()).hexdigest()
        with mock.patch.object(server, "get_xkeen_version_info", return_value=OLD), \
                mock.patch.object(server, "read_xkeen_service_log") as read:
            self.assertNotIn("revision", server.get_xkeen_settings(self.path))
            with self.assertRaisesRegex(ValueError, "не поддерживаются"):
                server.save_xkeen_settings(self.path, {"revision": revision, "maxCount": 5})
        read.assert_not_called()
        self.assertEqual(self.config.read_text(encoding="utf-8"), self.original)

    def test_rejects_stale_revision_and_invalid_numbers(self):
        with mock.patch.object(server, "get_xkeen_version_info", return_value=NEW):
            data = server.get_xkeen_settings(self.path)
            for value in (-1, True, 1.5, 10001):
                with self.assertRaises(ValueError):
                    server.save_xkeen_settings(self.path, {"revision": data["revision"], "maxCount": value})
            self.config.write_text(self.original + "\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "изменился"):
                server.save_xkeen_settings(self.path, {"revision": data["revision"], "maxCount": 0})
        self.assertEqual(self.config.read_text(encoding="utf-8"), self.original + "\n")

    def test_insert_missing_sections_preserves_jsonc(self):
        text = '{"xkeen": {"policy": [] // keep\n}}'
        for key, value in (("mode", "file"), ("level", "warn"), ("max_kb", 100)):
            text = server.edit_xkeen_json_setting(text, ("xkeen", "logging", key), value)
        self.assertIn("// keep", text)
        self.assertEqual(json.loads(server.strip_json_comments(text))["xkeen"]["logging"],
                         {"mode": "file", "level": "warn", "max_kb": 100})

    def test_log_is_bounded_and_does_not_return_partial_record(self):
        self.log.write_text("old\n" + "line\n" * 200 + "latest\npartial secret", encoding="utf-8")
        result = server.read_xkeen_service_log(self.path, {})
        self.assertEqual(len(result.splitlines()), 100)
        self.assertTrue(result.endswith("latest"))
        self.assertNotIn("partial", result)


class XkeenUpdateSafetyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.backup = self.directory / NAME
        (self.backup / "_xkeen/01_info").mkdir(parents=True)
        (self.backup / "xkeen").write_text("#!/bin/sh\n", encoding="utf-8")
        (self.backup / "_xkeen/import.sh").write_text("#!/bin/sh\n", encoding="utf-8")
        (self.backup / "_xkeen/01_info/01_info_variable.sh").write_text(
            'xkeen_current_version="2.3"\nxkeen_build="Beta"\nbuild_timestamp="2027-01-01 16:30:38 MSK"\n', encoding="utf-8")

    def test_same_beta_build_cannot_claim_newer_update(self):
        expected = {**NEW, "buildTimestamp": "2027-01-01 17:00:00 MSK"}
        for actual in (NEW, {**NEW, "buildTimestamp": ""}):
            with self.assertRaisesRegex(RuntimeError, "дата сборки"):
                server.verify_xkeen_update_version(NEW, actual, "beta", expected)
        server.verify_xkeen_update_version(NEW, expected, "beta", expected)
        server.verify_xkeen_update_version(OLD, OLD, "stable", {})
        with self.assertRaises(RuntimeError):
            server.verify_xkeen_update_version(NEW, OLD, "beta", {})

    def test_rollback_rejects_unrelated_or_incomplete_copy(self):
        with mock.patch.object(server, "xkeen_backup_candidates", return_value=(self.directory, [NAME, "zzz-xkeen"])), \
                mock.patch.object(server, "run_component_command") as command:
            with self.assertRaisesRegex(RuntimeError, "не совпадает"):
                server.restore_xkeen_checked(self.directory, "xkeen", self.directory, NAME, True, previous=NEW)
        command.assert_not_called()
        (self.backup / "_xkeen/import.sh").unlink()
        with self.assertRaises(ValueError):
            server.xkeen_backup_identity(self.directory, NAME)

    def test_restore_verifies_exact_build_and_running_state(self):
        for actual, health, success in ((NEW, "ok", True), ({**NEW, "buildTimestamp": "2027-01-01 15:00:00 MSK"}, "ok", False), (NEW, "error", False)):
            with self.subTest(actual=actual, health=health), \
                    mock.patch.object(server, "xkeen_backup_candidates", return_value=(self.directory, [NAME])), \
                    mock.patch.object(server, "get_xkeen_version_info", return_value=actual), \
                    mock.patch.object(server, "get_xkeen_service_status", return_value={"state": health}), \
                    mock.patch.object(server, "run_component_command", return_value=(0, f"XKeen успешно восстановлен из: {NAME}")) as command:
                if success:
                    server.restore_xkeen_checked(self.directory, "xkeen", self.directory, NAME, True, previous=NEW)
                    self.assertEqual([call.args[0][1] for call in command.call_args_list], ["-n", "-n", "-kbr", "-start"])
                else:
                    with self.assertRaises(RuntimeError):
                        server.restore_xkeen_checked(self.directory, "xkeen", self.directory, NAME, True, previous=NEW)

    def test_invalid_script_prevents_native_restore(self):
        with mock.patch.object(server, "xkeen_backup_candidates", return_value=(self.directory, [NAME])), \
                mock.patch.object(server, "run_component_command", return_value=(2, "syntax error")) as command:
            with self.assertRaisesRegex(RuntimeError, "syntax error"):
                server.restore_xkeen_checked(self.directory, "xkeen", self.directory, NAME, True, previous=NEW)
        self.assertEqual([call.args[0][1] for call in command.call_args_list], ["-n"])

    def test_update_rejects_preexisting_backup_even_if_reported(self):
        with mock.patch.object(server, "find_xkeen_binary", return_value="xkeen"), \
                mock.patch.object(server, "get_xkeen_service_status", return_value={"state": "ok"}), \
                mock.patch.object(server, "get_xkeen_version_info", return_value=NEW), \
                mock.patch.object(server, "cached_xkeen_update_target", return_value={**NEW, "buildTimestamp": "2027-01-01 17:00:00 MSK"}), \
                mock.patch.object(server, "xkeen_backup_candidates", return_value=(self.directory, [NAME])), \
                mock.patch.object(server, "run_component_command", return_value=(0, f"Резервная копия XKeen создана: {NAME}")) as command:
            with self.assertRaisesRegex(RuntimeError, "безопасный автоматический откат не подтверждён"):
                server.run_xkeen_component_action(self.directory, "update")
        self.assertEqual([call.args[0][1] for call in command.call_args_list], ["-uk"])

    def test_timeout_does_not_race_native_update_with_rollback(self):
        timeout = subprocess.TimeoutExpired(["xkeen", "-uk"], 600,
            output=f"Резервная копия XKeen создана: {NAME}".encode())
        with mock.patch.object(server, "find_xkeen_binary", return_value="xkeen"), \
                mock.patch.object(server, "get_xkeen_service_status", return_value={"state": "ok"}), \
                mock.patch.object(server, "get_xkeen_version_info", return_value=NEW), \
                mock.patch.object(server, "cached_xkeen_update_target", return_value={}), \
                mock.patch.object(server, "xkeen_backup_candidates", return_value=(self.directory, [])), \
                mock.patch.object(server, "run_component_command", side_effect=timeout) as command:
            with self.assertRaisesRegex(RuntimeError, "состояние неизвестно"):
                server.run_xkeen_component_action(self.directory, "update")
        self.assertEqual([call.args[0][1] for call in command.call_args_list], ["-uk"])


if __name__ == "__main__":
    unittest.main()
