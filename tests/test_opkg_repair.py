import os
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "router"))
import mihui_server as server


VERSION = "2025.11.05~80503d94-1"
REVISION = "80503d94"
PROBE_OK = {"state": "ok", "version": "opkg version 80503d94e356476250adaf1f669ee955ec26de76 (2025-11-05)",
            "packages": f"opkg - {VERSION}\ncurl - 8.15.0-2\n", "message": "opkg исправен"}
BROKEN = {"state": "segfault", "message": "Segmentation fault (139)", "repairAvailable": True}


class OpkgRepairTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        self.binary = self.folder / "opkg"
        self.original = b"broken original binary" * 10
        self.new = b"replacement executable" * 10
        self.binary.write_bytes(self.original)
        self.config = self.folder / "opkg.conf"
        self.config.write_text("src/gz entware http://bin.entware.net/aarch64-k3.10\n")
        self.database = self.folder / "status"
        self.database.write_text(f"Package: opkg\nVersion: {VERSION}\nStatus: install user installed\n\n")
        for name, value in (("OPKG_BINARY", self.binary), ("OPKG_CONFIG", self.config), ("OPKG_STATUS", self.database)):
            patch = mock.patch.object(server, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        self.saved_job = server.snapshot_component_action_state()
        self.addCleanup(server.update_component_action_state, **self.saved_job)

    def test_detects_direct_signal_and_shell_exit(self):
        for code in (-11, 139):
            with self.subTest(code=code), mock.patch.object(server.subprocess, "run", return_value=
                    subprocess.CompletedProcess([], code, stdout=b"")), mock.patch.object(server, "opkg_repair_identity",
                    return_value=("aarch64-k3.10", VERSION, REVISION, b"hash")):
                health = server.get_opkg_health()
                self.assertEqual(health["state"], "segfault")
                self.assertTrue(health["repairAvailable"])
        with mock.patch.object(server.subprocess, "run", side_effect=[
                subprocess.CompletedProcess([], 0, stdout=b"opkg version test"),
                subprocess.CompletedProcess([], -11, stdout=b"")]):
            self.assertEqual(server.probe_opkg(self.binary)["state"], "segfault")

    def test_exact_version_and_architecture_from_local_database(self):
        with mock.patch.object(server.platform, "machine", return_value="aarch64"), \
                mock.patch.object(server.struct, "calcsize", return_value=8):
            self.assertEqual(server.opkg_repair_identity()[:3], ("aarch64-k3.10", VERSION, REVISION))
            self.config.write_text("src/gz entware http://mirror.invalid/mipselsf-k3.4\n")
            with self.assertRaisesRegex(RuntimeError, "Архитектура"):
                server.opkg_repair_identity()
        with mock.patch.object(server.platform, "machine", return_value="mips"), \
                mock.patch.object(server.struct, "calcsize", return_value=4):
            self.assertEqual(server.opkg_repair_identity()[0], "mipselsf-k3.4")

    def test_candidate_revision_and_package_database_are_required(self):
        with mock.patch.object(server, "probe_opkg", return_value=PROBE_OK):
            server.verify_opkg_candidate(self.binary, VERSION, REVISION)
        for result in ({**PROBE_OK, "version": "opkg version deadbeef"},
                       {**PROBE_OK, "packages": "curl - 8.15.0-2"}, BROKEN):
            with self.subTest(result=result), mock.patch.object(server, "probe_opkg", return_value=result):
                with self.assertRaises(RuntimeError):
                    server.verify_opkg_candidate(self.binary, VERSION, REVISION)

    def test_download_fixed_https_and_reject_wrong_elf(self):
        candidate = self.folder / "candidate"
        def download(command, **kwargs):
            self.assertEqual(command[-1], "https://bin.entware.net/aarch64-k3.10/installer/opkg")
            self.assertEqual(command[1], "-q")
            self.assertNotIn("--location", command)
            self.assertNotIn("--insecure", command)
            candidate.write_bytes(b"\x7fELF" + bytes([1, 1]) + b"\0" * 12 + b"\x08\x00")
            return subprocess.CompletedProcess(command, 0, stdout=b"")
        with mock.patch.object(server.subprocess, "run", side_effect=download):
            with self.assertRaisesRegex(RuntimeError, "архитектуре"):
                server.download_opkg_candidate("aarch64-k3.10", candidate)
            with self.assertRaises(RuntimeError):
                server.download_opkg_candidate("../../evil", candidate)

    def test_repair_only_with_explicit_confirmation(self):
        for payload in ({"component": "entware", "action": "repair"},
                        {"component": "entware", "action": "repair", "confirm": "true"},
                        {"component": "entware", "action": "repair", "confirm": True, "target": "evil"}):
            with self.assertRaises(ValueError):
                server.validate_component_action(self.folder, payload)
        self.assertEqual(server.validate_component_action(self.folder, {"component": "entware", "action": "repair", "confirm": True})["action"], "repair")

    def test_healthy_binary_is_never_downloaded_or_replaced(self):
        with mock.patch.object(server, "ensure_opkg_idle"), mock.patch.object(server, "get_opkg_health", return_value=PROBE_OK), \
                mock.patch.object(server, "download_opkg_candidate") as download:
            server.repair_opkg()
        download.assert_not_called()
        self.assertEqual(self.binary.read_bytes(), self.original)

    def test_legacy_without_known_opkg_path_keeps_native_update(self):
        with mock.patch.object(server, "OPKG_BINARY", self.folder / "missing"), \
                mock.patch.object(server, "probe_opkg") as probe:
            server.require_opkg_health()
            self.assertFalse(server.get_opkg_health()["repairAvailable"])
        probe.assert_not_called()

    def test_unsupported_or_busy_entware_is_not_repaired(self):
        for health in ({"state": "segfault", "message": "unknown version", "repairAvailable": False},
                       {"state": "error", "message": "database error", "repairAvailable": False}):
            with mock.patch.object(server, "ensure_opkg_idle"), mock.patch.object(server, "get_opkg_health", return_value=health), \
                    mock.patch.object(server, "download_opkg_candidate") as download:
                with self.assertRaises(RuntimeError):
                    server.repair_opkg()
            download.assert_not_called()
        with mock.patch.object(server, "snapshot_active_xkeen_command_job", return_value={"status": "running"}), \
                mock.patch.object(server, "download_opkg_candidate") as download:
            with self.assertRaisesRegex(RuntimeError, "активную команду"):
                server.repair_opkg()
            download.assert_not_called()
        self.assertEqual(self.binary.read_bytes(), self.original)

    def test_safe_replacement_and_rollback(self):
        real_lstat = Path.lstat
        def lstat(path):
            value = real_lstat(path)
            if path == self.binary:
                return SimpleNamespace(**{name: getattr(value, name) for name in
                    ("st_dev", "st_ino", "st_mtime_ns", "st_size", "st_gid")}, st_uid=0, st_mode=stat.S_IFREG | 0o755)
            return value
        for fail_at in (None, "candidate", "installed"):
            with self.subTest(fail_at=fail_at):
                self.binary.write_bytes(self.original)
                def verify(path, *args):
                    if (fail_at == "candidate" and path != self.binary) or (fail_at == "installed" and path == self.binary):
                        raise RuntimeError("failed validation")
                with mock.patch.object(Path, "lstat", lstat), mock.patch.object(server, "ensure_opkg_idle"), \
                        mock.patch.object(server, "get_opkg_health", return_value=BROKEN), \
                        mock.patch.object(server, "opkg_repair_identity", return_value=("aarch64-k3.10", VERSION, REVISION, b"hash")), \
                        mock.patch.object(server, "download_opkg_candidate", side_effect=lambda feed, path: path.write_bytes(self.new)), \
                        mock.patch.object(server, "verify_opkg_candidate", side_effect=verify), \
                        mock.patch.object(server, "sync_opkg_directory"), mock.patch.object(server.os, "chown", create=True):
                    if fail_at is None:
                        server.repair_opkg()
                        self.assertEqual(self.binary.read_bytes(), self.new)
                        self.assertTrue(any(path.read_bytes() == self.original for path in self.folder.glob("opkg.mihui-backup-*")))
                    else:
                        with self.assertRaises(RuntimeError):
                            server.repair_opkg()
                        self.assertEqual(self.binary.read_bytes(), self.original)

    def test_preflight_before_dns_or_xkeen_and_repair_without_service_stop(self):
        with mock.patch.object(server, "get_opkg_health", return_value=BROKEN), \
                mock.patch.object(server, "suspend_dns_capture") as dns, \
                mock.patch.object(server, "run_xkeen_component_action") as xkeen, \
                mock.patch.object(server, "repair_opkg") as repair:
            for request in ({"component": "xkeen", "action": "update"},
                            {"component": "xkeen", "action": "channel", "target": "beta"},
                            {"component": "all", "action": "update", "updates": [{"component": "xkeen"}]}):
                server.run_component_action(self.folder, request)
                self.assertFalse(server.snapshot_component_action_state()["ok"])
            server.run_component_action(self.folder, {"component": "entware", "action": "repair"})
            self.assertTrue(server.snapshot_component_action_state()["ok"])
        dns.assert_not_called()
        xkeen.assert_not_called()
        repair.assert_called_once()

    def test_console_cannot_start_during_repair(self):
        server.update_component_action_state(running=True, component="entware", action="repair")
        with mock.patch.object(server.threading, "Thread") as thread:
            self.assertIsNone(server.start_xkeen_command_job(self.folder, "-uk"))
        thread.assert_not_called()


if __name__ == "__main__":
    unittest.main()
