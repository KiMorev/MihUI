import base64
import contextlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import unittest
import urllib.parse
import urllib.error
import urllib.request
from unittest import mock
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR / "router"))

import mihui_server  # noqa: E402


class ProviderPayloadHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.server.request_count = getattr(self.server, "request_count", 0) + 1
        parsed = urllib.parse.urlsplit(self.path)
        self.server.received_user_agent = self.headers.get("User-Agent")
        self.server.received_hwid = self.headers.get("x-hwid")
        self.server.received_hwid_query = urllib.parse.parse_qs(parsed.query).get("hwid", [""])[0]
        if parsed.path == "/happ-xray-encrypted":
            body = (
                b"oS/iqqIyUhAKUeW5tDj3i4xh4boBFy3hyfwbFLPbRiQeH8bK9fKRKLvnJ94QvPWoT1su17CS/x92I2/k7mCKdSZWLjOikEstFPAXzFgwr7x1cm/lgoAFJh0SmMbnK3U7l8BbTOGtwszRV23fE/X3hJmKZOU6EarMr6e/DKoPwsNr+7z67NBr60MysM7kZFrQoyW8R6pfvHNj98+kCSFUlGa1FxobWjgOY6ShrXg5c+H/OiAf62zomQDYFz/+tu/CFJ/LXdZOkavVWZlCmOS0nvcfIfVh63fo3IbWmbq5LNI5pd1Y0+L3SO6Lj8cOa7daxvHV6nfU3aPxt+SfN21szCjnf1or2J/hK7mCOpOmm/J2wKhPbQPK3gmxn4NbQaO4wITNnEMT/lYrrqBzOL/QI9pffkLd6cDotE8xIDGuYVQLYZ+KbzmHRqOKOZ/AJWRnyuOjhhzD+d8BJYNd07IDyEeVAxVUKzBerX+Cn+/Faixlc0QX6EAH/sj+PIxsdrQFyUl4zkaq3opHzJENrWskE2iUqDO11A=="
            )
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Encrypt-Tag", "ynxkhMQfLZ15yDx7ixkCqA==")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/xray.json":
            body = json.dumps(
                {
                    "remarks": "Тест 🚀",
                    "outbounds": [
                        {
                            "protocol": "vless",
                            "settings": {
                                "vnext": [
                                    {
                                        "address": "example.com",
                                        "port": 443,
                                        "users": [
                                            {
                                                "id": "550e8400-e29b-41d4-a716-446655440000",
                                                "encryption": "none",
                                                "flow": "xtls-rprx-vision",
                                                "security": "auto",
                                            }
                                        ],
                                    }
                                ]
                            },
                            "streamSettings": {
                                "network": "tcp",
                                "security": "reality",
                                "tcpSettings": {"header": {"type": "none"}},
                                "realitySettings": {
                                    "serverName": "example.com",
                                    "fingerprint": "chrome",
                                    "publicKey": "public-key",
                                    "shortId": "0123456789abcdef",
                                    "spiderX": "/",
                                },
                            },
                            "mux": {"enabled": False},
                        }
                    ],
                },
                ensure_ascii=False,
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/large-xray.json":
            body = b"x" * (mihui_server.XRAY_PROVIDER_ADAPTER_MAX_BYTES + 1)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/landing.html":
            target_url = f"http://127.0.0.1:{self.server.server_address[1]}/target.yaml"
            body = f'<html><body><a href="{target_url}">import</a></body></html>'.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/happ-required":
            if (
                str(self.headers.get("User-Agent") or "").startswith("Happ/")
                and self.headers.get("x-hwid") == "ABC123"
                and urllib.parse.parse_qs(parsed.query).get("hwid", [""])[0] == "ABC123"
            ):
                body = b"proxies:\n  - name: happ\n    type: direct\n"
                self.send_response(200)
                self.send_header("Content-Type", "text/yaml")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            body = b"<html><body>Open this subscription in Happ.</body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/happ-base64":
            if str(self.headers.get("User-Agent") or "").startswith("Happ/"):
                payload = b"proxies:\n  - name: encoded\n    type: direct\n"
                body = base64.urlsafe_b64encode(payload).rstrip(b"=")
                self.send_response(200)
                self.send_header("Content-Type", "text/plain")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            body = b"<html><body>Open this subscription in Happ.</body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/plain-html":
            body = b"<html><body>No subscription here.</body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        body = b"proxies:\n  - name: local\n    type: direct\n"
        self.send_response(200)
        self.send_header("Content-Type", "text/yaml")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_args):
        return


class ProviderAdapterTests(unittest.TestCase):
    def setUp(self):
        with mihui_server.xray_provider_adapter_status_lock:
            mihui_server.xray_provider_adapter_statuses.clear()

    def test_config_check_own_messages_are_russian_and_external_output_is_preserved(self):
        with mock.patch.object(mihui_server, "find_mihomo_binary", return_value=None):
            result = mihui_server.check_mihomo_config(Path("."), "")
        self.assertEqual(result["message"], "Исполняемый файл Mihomo не найден; проверка конфигурации пропущена")

        for returncode, output, expected in (
            (0, b"", "Конфигурация корректна"),
            (1, b"", "Проверка конфигурации не пройдена"),
            (1, b"external parser detail", "external parser detail"),
        ):
            with self.subTest(returncode=returncode, output=output), \
                tempfile.TemporaryDirectory() as temp_dir, \
                mock.patch.object(mihui_server, "find_mihomo_binary", return_value="mihomo"), \
                mock.patch.object(mihui_server, "write_temp_config_for_check", return_value=Path(temp_dir) / "check.yaml"), \
                mock.patch.object(mihui_server.subprocess, "run", return_value=mock.Mock(returncode=returncode, stdout=output)):
                result = mihui_server.check_mihomo_config(Path(temp_dir), "")
            self.assertEqual(result["message"], expected)

    def test_whitelist_domain_validation_messages_are_russian(self):
        for domain, expected in (
            ("", "Некорректное доменное имя"),
            ("*.example.com", "Доменные маски с символом * не поддерживаются"),
            ("-invalid.example", "Некорректная часть доменного имени"),
            ("127.0.0.1", "Укажите доменное имя, а не IP-адрес"),
        ):
            with self.subTest(domain=domain), self.assertRaisesRegex(ValueError, expected.replace("*", r"\*")):
                mihui_server.normalize_whitelist_domain(domain)
        with self.assertRaisesRegex(ValueError, "Количество доменов белого списка должно быть от 2 до 3"):
            mihui_server.parse_whitelist_domain_list("example.com", minimum=2, maximum=3)

    def test_missing_update_script_returns_utf8_russian_message(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            status, headers, body, returncode = mihui_server.run_cgi_script(Path(temp_dir))
        self.assertEqual(status, 500)
        self.assertEqual(returncode, 1)
        self.assertIn(("Content-Type", "application/json"), headers)
        self.assertEqual(json.loads(body.decode("utf-8"))["message"], "Скрипт обновления не найден")

    def save_whitelist_domain_snapshot(self, app_dir, updated_at=1000, prefix="allowed"):
        domains = [f"{prefix}-{index}.example.com" for index in range(100)]
        digest = mihui_server.hashlib.sha256("\n".join(domains).encode("utf-8")).hexdigest()
        mihui_server.write_json_atomic(
            mihui_server.whitelist_domain_list_snapshot_path(app_dir),
            {
                "source": mihui_server.WHITELIST_DOMAIN_SOURCE_NAME,
                "sourceUrl": mihui_server.WHITELIST_DOMAIN_SOURCE_URL,
                "updatedAt": updated_at,
                "count": len(domains),
                "sha256": digest,
                "domains": domains,
            },
        )
        return domains

    def test_update_progress_file_reports_phase_and_percentage(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            progress_file = Path(temp_dir) / "progress"
            progress_file.write_text("download\t42\n", encoding="utf-8")
            reported = []

            value = mihui_server.report_update_progress(
                progress_file,
                lambda phase, progress: reported.append((phase, progress)),
            )

        self.assertEqual(value, "download\t42")
        self.assertEqual(reported, [("download", 42)])

    def test_run_update_script_finishes_progress_at_complete(self):
        def run_cgi(_app_dir, progress_callback=None):
            progress_callback("extract", None)
            return 200, [], b'{"ok":true}', 0

        with mock.patch.object(mihui_server, "run_cgi_script", side_effect=run_cgi):
            mihui_server.run_update_script(Path("."))

        state = mihui_server.snapshot_update_state()
        self.assertFalse(state["running"])
        self.assertTrue(state["ok"])
        self.assertEqual(state["phase"], "complete")
        self.assertEqual(state["progress"], 100)

    def test_run_update_script_clears_running_state_after_timeout(self):
        with mihui_server.update_lock:
            mihui_server.update_state.update(
                {
                    "running": True,
                    "ok": None,
                    "phase": "download",
                    "progress": 100,
                    "message": "Запуск обновления",
                }
            )

        with mock.patch.object(
            mihui_server,
            "run_cgi_script",
            side_effect=subprocess.TimeoutExpired(["mihui-update"], 300),
        ):
            mihui_server.run_update_script(Path("."))

        state = mihui_server.snapshot_update_state()
        self.assertFalse(state["running"])
        self.assertFalse(state["ok"])
        self.assertEqual(state["phase"], "failed")
        self.assertIn("5 минут", state["message"])

    def start_provider_server(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ProviderPayloadHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        return server, thread

    def stop_provider_server(self, server, thread):
        server.shutdown()
        thread.join(timeout=2)
        server.server_close()

    def start_mihui_server(self, app_dir):
        www_dir = Path(app_dir) / "www"
        www_dir.mkdir(parents=True, exist_ok=True)
        handler = lambda *args, **kwargs: mihui_server.MihuiHandler(
            *args, directory=str(www_dir), **kwargs
        )
        mihui_server.MihuiHandler.app_dir = Path(app_dir)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        return server, thread

    def post_json(self, server, path, payload, headers=None):
        request_headers = {"Content-Type": "application/json"}
        request_headers.update(headers or {})
        request = urllib.request.Request(
            f"http://127.0.0.1:{server.server_address[1]}{path}",
            data=json.dumps(payload).encode("utf-8"),
            headers=request_headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=3) as response:
                return response.status, json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            try:
                return error.code, json.loads(error.read().decode("utf-8"))
            finally:
                error.close()

    def get_json(self, server, path):
        with urllib.request.urlopen(
            f"http://127.0.0.1:{server.server_address[1]}{path}", timeout=3
        ) as response:
            return response.status, json.loads(response.read().decode("utf-8"))

    def test_fetch_provider_payload_forwards_headers(self):
        server, thread = self.start_provider_server()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}/sub.yaml"
            body, content_type = mihui_server.fetch_provider_payload(
                url,
                {"User-Agent": "MihomoTest/1.0", "x-hwid": "ABC123"},
            )
        finally:
            self.stop_provider_server(server, thread)

        self.assertIn(b"name: local", body)
        self.assertEqual(content_type, "text/yaml")
        self.assertEqual(server.received_user_agent, "MihomoTest/1.0")
        self.assertEqual(server.received_hwid, "ABC123")

    def test_fetch_provider_payload_follows_landing_link(self):
        server, thread = self.start_provider_server()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}/landing.html"
            body, content_type = mihui_server.fetch_provider_payload(url, {})
        finally:
            self.stop_provider_server(server, thread)

        self.assertIn(b"name: local", body)
        self.assertEqual(content_type, "text/yaml")

    def test_fetch_provider_payload_resolves_incy_import_url(self):
        server, thread = self.start_provider_server()
        try:
            target_url = f"http://127.0.0.1:{server.server_address[1]}/target.yaml"
            source_url = f"incy://import?url={urllib.parse.quote(target_url, safe='')}"
            body, content_type = mihui_server.fetch_provider_payload(source_url, {})
        finally:
            self.stop_provider_server(server, thread)

        self.assertIn(b"name: local", body)
        self.assertEqual(content_type, "text/yaml")

    def test_fetch_provider_payload_decodes_incy_import_base64_payload(self):
        payload = b"proxies:\n  - name: incy\n    type: direct\n"
        encoded = base64.urlsafe_b64encode(payload).decode("ascii").rstrip("=")
        source_url = f"incy://import/{encoded}"

        body, content_type = mihui_server.fetch_provider_payload(source_url, {})

        self.assertEqual(content_type, "text/yaml; charset=utf-8")
        self.assertIn(b"name: incy", body)

    def test_incy_import_accepts_case_insensitive_import_and_double_encoding(self):
        target = "https://example.com/sub?token=abc"
        encoded = urllib.parse.quote(urllib.parse.quote(target, safe=""), safe="")

        payload = mihui_server.extract_incy_import_payload(f"incy://import?Import={encoded}")

        self.assertEqual(payload, ("url", target))

    def test_happ_link_normalization_accepts_escaped_schemes(self):
        self.assertEqual(
            mihui_server.normalize_happ_crypt_url(r"happ\:\/\/crypt5/demo-token"),
            "happ://crypt5/demo-token",
        )
        self.assertEqual(
            mihui_server.normalize_landing_url("happ%253A%252F%252Fcrypt4%252Ftoken", ""),
            "happ://crypt4/token",
        )
        landing = br'<html><a href="happ\:\/\/crypt5/demo-token">Open</a></html>'
        self.assertEqual(
            mihui_server.extract_landing_provider_url(landing, "text/html", "https://example.com"),
            "happ://crypt5/demo-token",
        )

    def test_fetch_provider_payload_retries_happ_landing_with_happ_headers(self):
        server, thread = self.start_provider_server()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}/happ-required"
            body, content_type = mihui_server.fetch_provider_payload(
                url,
                {"User-Agent": "MihomoTest/1.0", "x-hwid": "ABC123"},
            )
        finally:
            self.stop_provider_server(server, thread)

        self.assertEqual(content_type, "text/yaml")
        self.assertIn(b"name: happ", body)
        self.assertEqual(server.received_user_agent, "Happ/1.0")
        self.assertEqual(server.received_hwid, "ABC123")
        self.assertEqual(server.received_hwid_query, "ABC123")

    def test_fetch_provider_payload_decodes_happ_landing_base64_payload(self):
        server, thread = self.start_provider_server()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}/happ-base64"
            body, content_type = mihui_server.fetch_provider_payload(url, {})
        finally:
            self.stop_provider_server(server, thread)

        self.assertEqual(content_type, "text/yaml; charset=utf-8")
        self.assertIn(b"name: encoded", body)

    def test_fetch_provider_payload_does_not_retry_plain_html_landing(self):
        server, thread = self.start_provider_server()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}/plain-html"
            body, content_type = mihui_server.fetch_provider_payload(
                url,
                {"User-Agent": "MihomoTest/1.0"},
            )
        finally:
            self.stop_provider_server(server, thread)

        self.assertEqual(content_type, "text/html; charset=utf-8")
        self.assertIn(b"No subscription here", body)
        self.assertEqual(server.request_count, 1)
        self.assertEqual(server.received_user_agent, "MihomoTest/1.0")

    def test_fetch_provider_payload_appends_hwid_when_requested(self):
        server, thread = self.start_provider_server()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}/target.yaml"
            mihui_server.fetch_provider_payload(url, {"x-hwid": "ABC123"}, append_hwid=True)
        finally:
            self.stop_provider_server(server, thread)

        self.assertEqual(server.received_hwid_query, "ABC123")

    def test_fetch_provider_payload_rejects_happ_crypt_url(self):
        with self.assertRaisesRegex(ValueError, "только ссылки HTTP/HTTPS и incy"):
            mihui_server.fetch_provider_payload("happ://crypt/example")

    def test_build_provider_request_headers_drops_hop_by_hop_headers(self):
        headers = mihui_server.build_provider_request_headers(
            {
                "Host": "127.0.0.1",
                "Connection": "keep-alive",
                "Content-Length": "10",
                "User-Agent": "MihomoTest/1.0",
                "x-hwid": "ABC123",
            }
        )

        self.assertEqual(headers, {"User-Agent": "MihomoTest/1.0", "x-hwid": "ABC123"})

    def test_convert_xray_json_provider_supports_vless_tcp_reality_and_partial_result(self):
        document = {
            "remarks": "Подписка 🚀",
            "outbounds": [
                {
                    "protocol": "vless",
                    "settings": {
                        "vnext": [
                            {
                                "address": "example.com",
                                "port": 443,
                                "users": [
                                    {
                                        "id": "550e8400-e29b-41d4-a716-446655440000",
                                        "encryption": "none",
                                        "flow": "xtls-rprx-vision",
                                        "security": "auto",
                                    },
                                    {"id": "not-a-uuid"},
                                ],
                            }
                        ]
                    },
                    "streamSettings": {
                        "network": "tcp",
                        "security": "reality",
                        "tcpSettings": {"header": {"type": "none"}},
                        "realitySettings": {
                            "serverName": "example.com",
                            "fingerprint": "chrome",
                            "password": "public-key-alias",
                            "shortId": "0123456789abcdef",
                            "allowInsecure": False,
                        },
                    },
                    "mux": {"enabled": False, "concurrency": 8},
                },
                {"protocol": "freedom"},
            ],
        }

        body, status = mihui_server.convert_xray_json_provider(
            json.dumps(document, ensure_ascii=False).encode("utf-8"),
            "Provider",
        )
        text = body.decode("utf-8")

        self.assertIn('name: "Подписка 🚀 · 1"', text)
        self.assertIn('uuid: "550e8400-e29b-41d4-a716-446655440000"', text)
        self.assertIn('public-key: "public-key-alias"', text)
        self.assertEqual(status["state"], "partial")
        self.assertEqual(status["sourceCount"], 2)
        self.assertEqual(status["convertedCount"], 1)
        self.assertEqual(status["skippedCount"], 1)
        self.assertEqual(status["skipped"][0]["code"], "invalid_uuid")

    def test_convert_xray_json_provider_rejects_unsupported_transport_without_empty_yaml(self):
        document = {
            "outbounds": [
                {
                    "protocol": "vless",
                    "settings": {
                        "vnext": [
                            {
                                "address": "example.com",
                                "port": 443,
                                "users": [{"id": "550e8400-e29b-41d4-a716-446655440000"}],
                            }
                        ]
                    },
                    "streamSettings": {"network": "quic", "security": "reality"},
                }
            ]
        }

        with self.assertRaisesRegex(mihui_server.XrayProviderError, "поддерживаемых") as raised:
            mihui_server.convert_xray_json_provider(json.dumps(document).encode(), "Provider")

        self.assertEqual(raised.exception.source_count, 1)
        self.assertEqual(raised.exception.skipped[0]["code"], "unsupported_network")

    def test_convert_xray_json_provider_supports_base64_nested_ws_without_tls(self):
        document = {
            "profiles": [
                {
                    "name": "WS node",
                    "outbounds": [
                        {
                            "protocol": "vless",
                            "settings": {
                                "vnext": [
                                    {
                                        "address": "ws.example",
                                        "port": 80,
                                        "users": [{"id": "550e8400-e29b-41d4-a716-446655440000"}],
                                    }
                                ]
                            },
                            "streamSettings": {
                                "network": "ws",
                                "security": "none",
                                "wsSettings": {"path": "/socket", "headers": {"Host": "cdn.example"}},
                            },
                        }
                    ],
                }
            ]
        }
        encoded = base64.urlsafe_b64encode(json.dumps(document).encode()).rstrip(b"=")

        body, status = mihui_server.convert_xray_json_provider(encoded, "Provider")
        text = body.decode("utf-8")

        self.assertEqual(status["convertedCount"], 1)
        self.assertIn('name: "WS node"', text)
        self.assertIn("network: ws", text)
        self.assertIn("ws-opts:", text)
        self.assertIn('path: "/socket"', text)
        self.assertNotIn("tls: true", text)

    def test_convert_xray_json_provider_supports_xhttp_and_hysteria2(self):
        document = {
            "configs": [
                {
                    "remarks": "XHTTP",
                    "outbounds": [
                        {
                            "protocol": "vless",
                            "settings": {
                                "vnext": [
                                    {
                                        "address": "xhttp.example",
                                        "port": 443,
                                        "users": [{"id": "550e8400-e29b-41d4-a716-446655440000"}],
                                    }
                                ]
                            },
                            "streamSettings": {
                                "network": "xhttp",
                                "security": "tls",
                                "xhttpSettings": {
                                    "path": "/x",
                                    "host": "edge.example",
                                    "mode": "auto",
                                    "noGrpcHeader": True,
                                    "reuseSettings": {"maxConcurrency": 2},
                                    "downloadSettings": {"serverName": "down.example", "skipCertVerify": True},
                                },
                                "tlsSettings": {"serverName": "xhttp.example", "fingerprint": "chrome"},
                            },
                        }
                    ],
                },
                {
                    "remarks": "Hysteria",
                    "outbounds": [
                        {
                            "protocol": "hysteria2",
                            "settings": {"address": "hy.example", "port": 8443, "password": "secret"},
                            "streamSettings": {"tlsSettings": {"serverName": "hy.example"}},
                        }
                    ],
                },
            ]
        }

        body, status = mihui_server.convert_xray_json_provider(json.dumps(document).encode(), "Provider")
        text = body.decode("utf-8")

        self.assertEqual(status["convertedCount"], 2)
        self.assertIn("network: xhttp", text)
        self.assertIn("xhttp-opts:", text)
        self.assertIn('mode: "auto"', text)
        self.assertIn('reuse-settings: {"max-concurrency": 2}', text)
        self.assertIn('download-settings: {"servername": "down.example", "skip-cert-verify": true}', text)
        self.assertIn("type: hysteria2", text)
        self.assertIn('password: "secret"', text)

    def test_convert_xray_json_provider_supports_grpc_and_httpupgrade(self):
        def vless_outbound(address, user_id, network, settings_key, settings):
            return {
                "protocol": "vless",
                "settings": {
                    "vnext": [
                        {
                            "address": address,
                            "port": 443,
                            "users": [{"id": user_id}],
                        }
                    ]
                },
                "streamSettings": {
                    "network": network,
                    "security": "tls",
                    settings_key: settings,
                    "tlsSettings": {"serverName": address, "fingerprint": "chrome"},
                },
            }

        document = {
            "outbounds": [
                vless_outbound(
                    "grpc.example",
                    "550e8400-e29b-41d4-a716-446655440000",
                    "grpc",
                    "grpcSettings",
                    {"serviceName": "proxy-service"},
                ),
                vless_outbound(
                    "upgrade.example",
                    "550e8400-e29b-41d4-a716-446655440001",
                    "httpupgrade",
                    "httpupgradeSettings",
                    {"path": "/upgrade", "host": "edge.example"},
                ),
            ]
        }

        body, status = mihui_server.convert_xray_json_provider(json.dumps(document).encode(), "Provider")
        text = body.decode("utf-8")

        self.assertEqual(status["convertedCount"], 2)
        self.assertIn("network: grpc", text)
        self.assertIn('grpc-service-name: "proxy-service"', text)
        self.assertIn("network: ws", text)
        self.assertIn("ws-opts:", text)
        self.assertIn('path: "/upgrade"', text)
        self.assertIn("v2ray-http-upgrade: true", text)

    def test_convert_xray_json_provider_supports_array_with_raw_tls_and_reality(self):
        documents = [
            {
                "remarks": "Reality node",
                "outbounds": [
                    {
                        "protocol": "vless",
                        "settings": {
                            "vnext": [
                                {
                                    "address": "reality.example",
                                    "port": 443,
                                    "users": [{"id": "550e8400-e29b-41d4-a716-446655440000"}],
                                }
                            ]
                        },
                        "streamSettings": {
                            "network": "raw",
                            "security": "reality",
                            "rawSettings": {"header": {"type": "none"}},
                            "realitySettings": {
                                "serverName": "reality.example",
                                "fingerprint": "chrome",
                                "publicKey": "public-key",
                                "shortId": "0a",
                            },
                        },
                    }
                ],
            },
            {
                "remarks": "TLS node",
                "outbounds": [
                    {
                        "protocol": "vless",
                        "settings": {
                            "vnext": [
                                {
                                    "address": "tls.example",
                                    "port": 443,
                                    "users": [{"id": "550e8400-e29b-41d4-a716-446655440001"}],
                                }
                            ]
                        },
                        "streamSettings": {
                            "network": "raw",
                            "security": "tls",
                            "rawSettings": {"header": {"type": "none"}},
                            "tlsSettings": {
                                "serverName": "tls.example",
                                "fingerprint": "chrome",
                                "alpn": ["h2"],
                            },
                        },
                    }
                ],
            },
        ]

        body, status = mihui_server.convert_xray_json_provider(json.dumps(documents).encode(), "Provider")
        text = body.decode("utf-8")

        self.assertEqual(status["convertedCount"], 2)
        self.assertIn('name: "Reality node · 1"', text)
        self.assertIn('name: "TLS node · 2"', text)
        self.assertIn("reality-opts:", text)
        self.assertIn('      - "h2"', text)

    def test_xray_provider_endpoint_converts_payload_and_records_safe_status(self):
        provider_server, provider_thread = self.start_provider_server()
        with tempfile.TemporaryDirectory() as temp_dir:
            mihui, mihui_thread = self.start_mihui_server(Path(temp_dir))
            try:
                source_url = f"http://127.0.0.1:{provider_server.server_address[1]}/xray.json?token=secret"
                path = (
                    f"{mihui_server.XRAY_PROVIDER_ADAPTER_PATH}?provider=Selective"
                    f"&url={urllib.parse.quote(source_url, safe='')}"
                )
                access_log = io.StringIO()
                with contextlib.redirect_stderr(access_log):
                    with urllib.request.urlopen(
                        f"http://127.0.0.1:{mihui.server_address[1]}{path}", timeout=3
                    ) as response:
                        status_code = response.status
                        content_type = response.headers.get("Content-Type")
                        body = response.read().decode("utf-8")
            finally:
                self.stop_provider_server(mihui, mihui_thread)
                self.stop_provider_server(provider_server, provider_thread)

        self.assertEqual(status_code, 200)
        self.assertEqual(content_type, "text/yaml; charset=utf-8")
        self.assertIn('name: "Тест 🚀"', body)
        adapter = mihui_server.get_xray_provider_adapter_status("Selective")
        self.assertEqual(adapter["state"], "ok")
        self.assertNotIn("secret", json.dumps(adapter, ensure_ascii=False))
        self.assertNotIn("secret", access_log.getvalue())

    def test_xray_provider_endpoint_handles_happ_headers_and_encrypted_body(self):
        provider_server, provider_thread = self.start_provider_server()
        with tempfile.TemporaryDirectory() as temp_dir:
            mihui, mihui_thread = self.start_mihui_server(Path(temp_dir))
            try:
                source_url = f"http://127.0.0.1:{provider_server.server_address[1]}/happ-xray-encrypted?key=key01"
                path = (
                    f"{mihui_server.XRAY_PROVIDER_ADAPTER_PATH}?provider=Happ"
                    f"&url={urllib.parse.quote(source_url, safe='')}&source=happ"
                )
                request = urllib.request.Request(
                    f"http://127.0.0.1:{mihui.server_address[1]}{path}",
                    headers={"x-hwid": "ABC123", "User-Agent": "MihomoTest/1.0"},
                )
                with urllib.request.urlopen(request, timeout=3) as response:
                    status_code = response.status
                    body = response.read().decode("utf-8")
            finally:
                self.stop_provider_server(mihui, mihui_thread)
                self.stop_provider_server(provider_server, provider_thread)

        self.assertEqual(status_code, 200)
        self.assertIn('name: "Happ encrypted"', body)
        self.assertEqual(provider_server.received_user_agent, "Happ/1.0")
        self.assertEqual(provider_server.received_hwid, "ABC123")
        self.assertEqual(provider_server.received_hwid_query, "ABC123")

    def test_xray_provider_endpoint_enforces_dedicated_payload_limit(self):
        provider_server, provider_thread = self.start_provider_server()
        with tempfile.TemporaryDirectory() as temp_dir:
            mihui, mihui_thread = self.start_mihui_server(Path(temp_dir))
            try:
                source_url = f"http://127.0.0.1:{provider_server.server_address[1]}/large-xray.json"
                path = (
                    f"{mihui_server.XRAY_PROVIDER_ADAPTER_PATH}?provider=Large"
                    f"&url={urllib.parse.quote(source_url, safe='')}"
                )
                with self.assertRaises(urllib.error.HTTPError) as raised:
                    urllib.request.urlopen(
                        f"http://127.0.0.1:{mihui.server_address[1]}{path}", timeout=3
                    )
                error_code = raised.exception.code
                raised.exception.close()
            finally:
                self.stop_provider_server(mihui, mihui_thread)
                self.stop_provider_server(provider_server, provider_thread)

        self.assertEqual(error_code, 413)
        self.assertEqual(mihui_server.get_xray_provider_adapter_status("Large")["code"], "payload_too_large")

    def test_config_endpoint_returns_actual_xray_adapter_port(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("proxy-providers: {}\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            server, thread = self.start_mihui_server(app_dir)
            try:
                status, result = self.get_json(server, "/api/config")
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertEqual(
            result["xrayProviderAdapterUrl"],
            f"http://127.0.0.1:{server.server_address[1]}{mihui_server.XRAY_PROVIDER_ADAPTER_PATH}",
        )

    def test_provider_statuses_include_configured_xray_adapter_without_mihomo_cache(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text(
                "proxy-providers:\n  Selective:\n    type: http\n    url: http://127.0.0.1/x\n",
                encoding="utf-8",
            )
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            mihui_server.record_xray_provider_adapter_error(
                "Selective", "invalid_json", "Источник не содержит корректный Xray JSON"
            )
            with mock.patch.object(
                mihui_server,
                "mihomo_api_request",
                return_value={"providers": {}},
            ):
                result = mihui_server.get_proxy_provider_statuses(app_dir)

        self.assertTrue(result["ok"])
        self.assertEqual(result["providers"][0]["name"], "Selective")
        self.assertEqual(result["providers"][0]["adapter"]["state"], "error")
        self.assertNotIn("providerName", result["providers"][0]["adapter"])

    def test_provider_update_result_carries_current_adapter_state(self):
        mihui_server.record_xray_provider_adapter_status(
            "Selective",
            {
                "mode": "xray-json",
                "state": "partial",
                "sourceCount": 3,
                "convertedCount": 2,
                "skippedCount": 1,
                "updatedAt": "2026-08-05T12:00:00+03:00",
                "message": "Преобразовано 2 из 3; пропущено 1",
                "skipped": [],
            },
        )
        with mock.patch.object(mihui_server, "mihomo_api_request", return_value={}):
            result = mihui_server.update_proxy_provider(Path("."), "Selective")

        self.assertTrue(result["ok"])
        self.assertEqual(result["adapter"]["state"], "partial")

    def test_mihomo_service_status_reports_version(self):
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            return_value={"version": "1.19.9"},
        ):
            result = mihui_server.get_mihomo_service_status(Path("."))

        self.assertEqual(result["state"], "ok")
        self.assertEqual(result["detail"], "1.19.9")

    def test_mihomo_service_status_reports_api_error(self):
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            side_effect=RuntimeError("connection refused"),
        ):
            result = mihui_server.get_mihomo_service_status(Path("."))

        self.assertEqual(result["state"], "error")
        self.assertIn("connection refused", result["detail"])

    def test_xkeen_service_status_reports_missing_binary(self):
        with mock.patch.object(mihui_server, "find_xkeen_binary", return_value=""):
            result = mihui_server.get_xkeen_service_status(Path("."))

        self.assertEqual(result["state"], "unavailable")

    def test_xkeen_service_status_uses_status_command(self):
        completed = mihui_server.subprocess.CompletedProcess(
            ["/opt/bin/xkeen", "-status"], 0, stdout="running\n".encode()
        )
        with mock.patch.object(
            mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"
        ), mock.patch.object(mihui_server.subprocess, "run", return_value=completed) as run:
            result = mihui_server.get_xkeen_service_status(Path("."))

        self.assertEqual(result["state"], "ok")
        self.assertEqual(result["detail"], "running")
        run.assert_called_once_with(
            ["/opt/bin/xkeen", "-status"],
            stdout=mihui_server.subprocess.PIPE,
            stderr=mihui_server.subprocess.STDOUT,
            timeout=mihui_server.XKEEN_STATUS_TIMEOUT,
            check=False,
        )

    def test_xkeen_network_validation_reports_invalid_lines_and_port_priority(self):
        result = mihui_server.validate_xkeen_network_files(
            {
                "portProxying": "80\n70000\n",
                "portExclude": "443\n",
                "ipExclude": "not-an-ip\n",
                "xkeenConfig": '{\n  // comment\n  "xkeen": {"policy": [{}]}\n}\n',
            }
        )

        self.assertFalse(result["ok"])
        self.assertEqual({error["file"] for error in result["errors"]}, {"portProxying", "ipExclude", "xkeenConfig"})
        self.assertEqual(result["warnings"][0]["code"], "port-priority")

    def test_save_xkeen_network_files_restarts_once_after_atomic_write(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            xkeen_dir = app_dir / "xkeen"
            xkeen_dir.mkdir()
            proxying = xkeen_dir / "port_proxying.lst"
            proxying.write_text("80\n", encoding="utf-8")
            (xkeen_dir / "port_exclude.lst").write_text("", encoding="utf-8")
            (xkeen_dir / "ip_exclude.lst").write_text("", encoding="utf-8")
            (xkeen_dir / "xkeen.json").write_text("{}\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(f'MIHUI_XKEEN_DIR="{xkeen_dir}"\n', encoding="utf-8")
            with mock.patch.object(mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"), mock.patch.object(
                mihui_server,
                "run_xkeen_restart",
                return_value={"ok": True, "message": "XKeen перезапущен"},
            ) as restart:
                result = mihui_server.save_xkeen_network_files(app_dir, {"portProxying": "80\n443\n"})
                invalid = mihui_server.save_xkeen_network_files(app_dir, {"portProxying": "70000\n"})

            self.assertTrue(result["ok"])
            self.assertTrue(result["restarted"])
            self.assertFalse(invalid["ok"])
            self.assertEqual(proxying.read_text(encoding="utf-8"), "80\n443\n")
            restart.assert_called_once_with(app_dir, "/opt/bin/xkeen")

    def test_save_xkeen_network_files_restores_originals_after_restart_failure(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            xkeen_dir = app_dir / "xkeen"
            xkeen_dir.mkdir()
            proxying = xkeen_dir / "port_proxying.lst"
            proxying.write_text("80\n", encoding="utf-8")
            (xkeen_dir / "port_exclude.lst").write_text("", encoding="utf-8")
            (xkeen_dir / "ip_exclude.lst").write_text("", encoding="utf-8")
            (xkeen_dir / "xkeen.json").write_text("{}\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(f'MIHUI_XKEEN_DIR="{xkeen_dir}"\n', encoding="utf-8")
            restarts = [
                {"ok": False, "message": "restart failed"},
                {"ok": True, "message": "restored"},
            ]
            with mock.patch.object(mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"), mock.patch.object(
                mihui_server, "run_xkeen_restart", side_effect=restarts
            ) as restart:
                result = mihui_server.save_xkeen_network_files(app_dir, {"portProxying": "443\n"})

            self.assertFalse(result["ok"])
            self.assertTrue(result["rolledBack"])
            self.assertEqual(proxying.read_text(encoding="utf-8"), "80\n")
            self.assertEqual(restart.call_count, 2)

    def test_xkeen_network_files_endpoint_requires_fixed_action_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            server, thread = self.start_mihui_server(Path(temp_dir))
            try:
                status, result = self.post_json(
                    server,
                    "/api/xkeen/network-files",
                    {"files": {"portProxying": "80\n"}},
                )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 403)
        self.assertFalse(result["ok"])

    def test_xkeen_command_catalog_and_allowlist_stay_in_sync(self):
        catalog_flags = [
            item["flag"]
            for group in mihui_server.XKEEN_COMMAND_GROUPS
            for item in group["items"]
        ]

        self.assertEqual(len(catalog_flags), len(set(catalog_flags)))
        self.assertEqual(set(catalog_flags), mihui_server.XKEEN_COMMAND_FLAGS)
        self.assertNotIn("-rrk", catalog_flags)
        self.assertTrue({"-i", "-restart", "-diag", "-remove"}.issubset(catalog_flags))

    def test_component_metadata_retries_dns_failure_using_ipv4(self):
        request = urllib.request.Request("https://api.github.com/repos/test/test/releases",
                                         headers={"User-Agent": "MihUI"})
        error = urllib.error.URLError(mihui_server.socket.gaierror(-2, "DNS failure"))
        with mock.patch.object(urllib.request, "urlopen", side_effect=error), mock.patch.object(
            mihui_server.subprocess, "run",
            return_value=mock.Mock(returncode=0, stdout=b"[]", stderr=b""),
        ) as run:
            self.assertEqual(mihui_server.fetch_component_metadata(request, 1024), b"[]")
        command = run.call_args.args[0]
        self.assertEqual(command[:4], ["curl", "-4", "--doh-url", "https://1.1.1.1/dns-query"])
        self.assertIn("User-agent: MihUI", command)
        self.assertEqual(command[-1], request.full_url)

    def test_component_metadata_does_not_retry_http_or_tls_errors(self):
        request = urllib.request.Request("https://api.github.com/")
        errors = [urllib.error.HTTPError(request.full_url, 403, "Forbidden", {}, None),
                  urllib.error.URLError(mihui_server.ssl.SSLError("TLS failure"))]
        for error in errors:
            with self.subTest(error=error), mock.patch.object(
                urllib.request, "urlopen", side_effect=error
            ), mock.patch.object(mihui_server.subprocess, "run") as run:
                with self.assertRaises(urllib.error.URLError):
                    mihui_server.fetch_component_metadata(request, 1024)
                run.assert_not_called()

    def test_component_metadata_success_does_not_use_curl(self):
        response = mock.MagicMock()
        response.__enter__.return_value.read.return_value = b"[]"
        with mock.patch.object(urllib.request, "urlopen", return_value=response), mock.patch.object(
            mihui_server.subprocess, "run"
        ) as run:
            self.assertEqual(mihui_server.fetch_component_metadata(
                urllib.request.Request("https://api.github.com/"), 1024), b"[]")
            run.assert_not_called()

    def test_component_update_ipv4_config_is_scoped_and_preserves_curl_settings(self):
        with tempfile.TemporaryDirectory() as home:
            original = Path(home, ".curlrc")
            original.write_text("silent\n", encoding="utf-8")
            paths = []
            def run(command, **kwargs):
                config = Path(kwargs["env"]["CURL_HOME"], ".curlrc")
                self.assertEqual(kwargs["env"]["RES_OPTIONS"], "timeout:5 attempts:2")
                self.assertEqual(config.read_text(), "silent\n\nipv4\n")
                paths.append(config)
                return mock.Mock(returncode=0, stdout=b"ok")
            with mock.patch.object(mihui_server, "_xkeen_command_environment", return_value={"HOME": home}), \
                 mock.patch.object(mihui_server.subprocess, "run", side_effect=run):
                for flag in ("-uk", "-um"):
                    self.assertEqual(mihui_server.run_component_command(["xkeen", flag]), (0, "ok"))
            self.assertTrue(all(not path.exists() for path in paths))
            self.assertEqual(original.read_text(), "silent\n")

    def test_component_dns_options_do_not_affect_other_commands_or_server(self):
        with mock.patch.dict(os.environ, {"RES_OPTIONS": "timeout:1 attempts:1"}), \
             mock.patch.object(mihui_server.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=b"ok")) as run:
            for flag in ("-uk", "-um"):
                mihui_server.run_component_command(["xkeen", flag])
                self.assertEqual(run.call_args.kwargs["env"]["RES_OPTIONS"], "timeout:5 attempts:2")
                self.assertEqual(os.environ["RES_OPTIONS"], "timeout:1 attempts:1")
            for flag in ("-start", "-stop", "-restart"):
                mihui_server.run_component_command(["xkeen", flag])
                self.assertEqual(run.call_args.kwargs["env"]["RES_OPTIONS"], "timeout:1 attempts:1")
                self.assertEqual(os.environ["RES_OPTIONS"], "timeout:1 attempts:1")
            for flag in ("-kb", "-kbr", "-pr"):
                mihui_server.run_component_command(["xkeen", flag])
                self.assertIsNone(run.call_args.kwargs["env"])

    def test_command_worker_cleans_up_process_on_error_stop_and_timeout(self):
        for scenario in ("error", "stop", "timeout"):
            with self.subTest(scenario=scenario), mock.patch.dict(
                mihui_server.xkeen_command_jobs, {}, clear=True
            ), mock.patch.object(mihui_server.threading.Thread, "start"):
                job = mihui_server.start_xkeen_command_job(Path("."), "-pr")
                stored = mihui_server.xkeen_command_jobs[job["id"]]
                stored["stopRequested"] = scenario == "stop"
                process = mock.Mock()
                process.poll.return_value = None
                def terminate(proc):
                    proc.poll.return_value = -15
                    proc.wait.return_value = -15
                with mock.patch.object(mihui_server, "pty", mock.Mock(openpty=lambda: (11, 12))), \
                     mock.patch.object(mihui_server, "find_xkeen_binary", return_value="/opt/sbin/xkeen"), \
                     mock.patch.object(mihui_server.subprocess, "Popen", return_value=process), \
                     mock.patch.object(mihui_server.os, "close"), \
                     mock.patch.object(mihui_server.select, "select", side_effect=OSError("PTY failed")), \
                     mock.patch.object(mihui_server, "XKEEN_COMMAND_TIMEOUT", -1 if scenario == "timeout" else 1800), \
                     mock.patch.object(mihui_server, "_terminate_xkeen_command_process", side_effect=terminate) as stop:
                    mihui_server._run_xkeen_command_job(Path("."), job["id"])
                stop.assert_called_once_with(process)
                self.assertIsNone(mihui_server.snapshot_active_xkeen_command_job())
                self.assertIsNone(stored["masterFd"])
                self.assertIsNotNone(stored["finishedAt"])
                self.assertEqual(stored["status"], "stopped" if scenario == "stop" else "error")

    def test_xkeen_commands_endpoint_returns_native_catalog(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            server, thread = self.start_mihui_server(Path(temp_dir))
            try:
                with mock.patch.object(mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"):
                    status, result = self.get_json(server, "/api/xkeen/commands")
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertTrue(result["available"])
        self.assertEqual(result["groups"], mihui_server.XKEEN_COMMAND_GROUPS)

    def test_xkeen_command_run_rejects_unknown_flags_before_execution(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            server, thread = self.start_mihui_server(Path(temp_dir))
            try:
                status, result = self.post_json(
                    server,
                    "/api/xkeen/commands/run",
                    {"flag": "-not-real"},
                    {"X-Mihui-Action": "xkeen-command"},
                )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 400)
        self.assertFalse(result["ok"])

    def test_xkeen_command_job_accepts_interactive_input_and_blocks_parallel_run(self):
        with mihui_server.xkeen_command_jobs_lock:
            mihui_server.xkeen_command_jobs.clear()
        try:
            with mock.patch.object(mihui_server.threading.Thread, "start", return_value=None):
                first = mihui_server.start_xkeen_command_job(Path("."), "-diag")
                second = mihui_server.start_xkeen_command_job(Path("."), "-status")

            self.assertIsNotNone(first)
            self.assertIsNone(second)
            self.assertEqual(mihui_server.snapshot_active_xkeen_command_job()["id"], first["id"])
            with mihui_server.xkeen_command_jobs_lock:
                job = mihui_server.xkeen_command_jobs[first["id"]]
                job.update({"status": "running", "masterFd": 17})
            with mock.patch.object(mihui_server.os, "write", return_value=2) as write:
                result = mihui_server.send_xkeen_command_input(first["id"], "1")

            self.assertTrue(result["ok"])
            write.assert_called_once_with(17, b"1\n")
            self.assertTrue(mihui_server.stop_xkeen_command_job(first["id"])["ok"])
            self.assertTrue(job["stopRequested"])
            job["status"] = "stopped"
            self.assertIsNone(mihui_server.snapshot_active_xkeen_command_job())
        finally:
            with mihui_server.xkeen_command_jobs_lock:
                mihui_server.xkeen_command_jobs.clear()

    def test_services_status_endpoint_is_read_only_and_returns_both_services(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            payload = {
                "ok": True,
                "checkedAt": 123,
                "services": {
                    "xkeen": {"state": "ok", "message": "XKeen работает", "detail": ""},
                    "mihomo": {"state": "ok", "message": "Mihomo отвечает", "detail": "1.19.9"},
                },
            }
            try:
                with mock.patch.object(mihui_server, "get_services_status", return_value=payload):
                    status, result = self.get_json(server, "/api/services/status")
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertEqual(result, payload)

    def test_services_status_reports_running_instance_after_version_file_changes(self):
        with tempfile.TemporaryDirectory() as temp_dir, \
                mock.patch.object(mihui_server, "get_xkeen_service_status", return_value={}), \
                mock.patch.object(mihui_server, "get_mihomo_service_status", return_value={}):
            app_dir = Path(temp_dir)
            version_file = app_dir / "VERSION"
            version_file.write_text("v0.2.154\n", encoding="utf-8")
            before = mihui_server.get_services_status(app_dir)
            version_file.write_text("v0.2.155\n", encoding="utf-8")
            after = mihui_server.get_services_status(app_dir)

        self.assertRegex(before["instanceId"], r"^[0-9a-f]{32}$")
        self.assertEqual(after["instanceId"], before["instanceId"])
        self.assertEqual(after["instanceId"], mihui_server.MIHUI_INSTANCE_ID)

    def test_components_status_marks_newer_versions(self):
        catalog = {
            "xkeen": {"latest": "v2.1", "versions": ["v2.1", "v2.0"], "error": ""},
            "mihomo": {"latest": "v1.19.28", "versions": ["v1.19.28", "v1.19.27"], "error": ""},
        }
        with mock.patch.object(
            mihui_server, "get_component_release_catalog", return_value=(catalog, 123)
        ), mock.patch.object(
            mihui_server,
            "get_xkeen_version_info",
            return_value={"installed": True, "version": "2.0", "channel": "Stable"},
        ), mock.patch.object(
            mihui_server,
            "read_mihomo_binary_version",
            return_value={"installed": True, "version": "1.19.27", "binary": "/opt/sbin/mihomo"},
        ):
            result = mihui_server.get_components_status(Path("."))

        self.assertEqual(result["updateCount"], 2)
        self.assertTrue(result["components"]["xkeen"]["updateAvailable"])
        self.assertTrue(result["components"]["mihomo"]["updateAvailable"])

    def test_components_status_does_not_compare_beta_xkeen_with_stable_release(self):
        catalog = {
            "xkeen": {"latest": "v2.1", "versions": ["v2.1"], "error": "stable unavailable"},
            "mihomo": {"latest": "", "versions": [], "error": ""},
        }
        with mock.patch.object(
            mihui_server, "get_component_release_catalog", return_value=(catalog, 123)
        ), mock.patch.object(
            mihui_server,
            "get_xkeen_version_info",
            return_value={"installed": True, "version": "2.0.1", "channel": "Beta"},
        ), mock.patch.object(
            mihui_server,
            "read_mihomo_binary_version",
            return_value={"installed": False, "version": "", "binary": ""},
        ):
            result = mihui_server.get_components_status(Path("."))

        xkeen = result["components"]["xkeen"]
        self.assertEqual(xkeen["channel"], "Beta")
        self.assertEqual(xkeen["latest"], "")
        self.assertEqual(xkeen["error"], "")
        self.assertFalse(xkeen["updateAvailable"])

    def test_xkeen_version_info_reads_beta_build_timestamp(self):
        output = "Версия XKeen 2.0.1 Beta (время сборки: 2026-07-16 18:16:57 MSK)\n"
        completed = mihui_server.subprocess.CompletedProcess(["xkeen", "-v"], 0, stdout=output.encode("utf-8"))
        with mock.patch.object(
            mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"
        ), mock.patch.object(mihui_server.subprocess, "run", return_value=completed):
            result = mihui_server.get_xkeen_version_info(Path("."))

        self.assertEqual(result["version"], "2.0.1")
        self.assertEqual(result["channel"], "Beta")
        self.assertEqual(result["buildTimestamp"], "2026-07-16 18:16:57 MSK")

    def test_parse_xkeen_beta_archive_reads_embedded_build_metadata(self):
        source = (
            'xkeen_current_version="2.0.1"\n'
            'xkeen_build="Beta"\n'
            'build_timestamp="2026-07-16 20:45:12 MSK"\n'
        ).encode("utf-8")
        body = io.BytesIO()
        with tarfile.open(fileobj=body, mode="w:gz") as archive:
            member = tarfile.TarInfo("_xkeen/01_info/01_info_variable.sh")
            member.size = len(source)
            archive.addfile(member, io.BytesIO(source))

        result = mihui_server.parse_xkeen_beta_archive(body.getvalue())

        self.assertEqual(result["version"], "2.0.1")
        self.assertEqual(result["buildTimestamp"], "2026-07-16 20:45:12 MSK")

    def test_components_status_compares_beta_build_timestamps_with_same_version(self):
        catalog = {
            "xkeen": {
                "latest": "v2.0.1",
                "versions": ["v2.0.1"],
                "error": "",
                "betaVersion": "2.0.1",
                "betaBuildTimestamp": "2026-07-16 20:45:12 MSK",
                "betaError": "",
            },
            "mihomo": {"latest": "", "versions": [], "error": ""},
        }
        with mock.patch.object(
            mihui_server, "get_component_release_catalog", return_value=(catalog, 123)
        ), mock.patch.object(
            mihui_server,
            "get_xkeen_version_info",
            return_value={
                "installed": True,
                "version": "2.0.1",
                "channel": "Beta",
                "buildTimestamp": "2026-07-16 18:16:57 MSK",
            },
        ), mock.patch.object(
            mihui_server,
            "read_mihomo_binary_version",
            return_value={"installed": False, "version": "", "binary": ""},
        ):
            result = mihui_server.get_components_status(Path("."))

        xkeen = result["components"]["xkeen"]
        self.assertEqual(xkeen["current"], "2.0.1")
        self.assertEqual(xkeen["latest"], "2.0.1")
        self.assertEqual(xkeen["buildTimestamp"], "2026-07-16 18:16:57 MSK")
        self.assertEqual(xkeen["latestBuildTimestamp"], "2026-07-16 20:45:12 MSK")
        self.assertTrue(xkeen["updateAvailable"])
        self.assertEqual(result["updateCount"], 1)

    def test_component_action_requires_custom_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            server, thread = self.start_mihui_server(Path(temp_dir))
            try:
                status, result = self.post_json(
                    server,
                    "/api/components/action",
                    {"component": "xkeen", "action": "update"},
                )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 403)
        self.assertFalse(result["ok"])

    def test_mihui_restart_requires_custom_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            server, thread = self.start_mihui_server(Path(temp_dir))
            try:
                status, result = self.post_json(server, "/api/mihui/restart", {})
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 403)
        self.assertFalse(result["ok"])

    def test_mihui_restart_schedules_service_restart(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(mihui_server, "schedule_mihui_restart") as restart:
                    status, result = self.post_json(
                        server,
                        "/api/mihui/restart",
                        {},
                        headers={"X-Mihui-Action": "mihui-restart"},
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 202)
        self.assertTrue(result["ok"])
        restart.assert_called_once_with(app_dir)

    def test_mihui_repair_requires_custom_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            server, thread = self.start_mihui_server(Path(temp_dir))
            try:
                status, result = self.post_json(server, "/api/mihui/repair", {})
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 403)
        self.assertFalse(result["ok"])

    def test_mihui_service_repair_is_required_only_for_old_owned_script(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            init_script = app_dir / "S99mihui"
            (app_dir / "mihui.env").write_text(
                f'MIHUI_INIT_SCRIPT="{init_script}"\n', encoding="utf-8"
            )
            init_script.write_text(
                '#!/bin/sh\nMIHUI_INIT_OWNER="KiMorev/MihUI"\nis_running() { kill -0 "$pid"; }\n',
                encoding="utf-8",
            )
            old_status = mihui_server.get_mihui_service_repair_status(app_dir)

            init_script.write_text(
                '#!/bin/sh\nMIHUI_INIT_OWNER="KiMorev/MihUI"\n'
                'pid_file_matches() { return 0; }\n'
                'is_running() { pid_file_matches "$PID_FILE" "$SERVICE_SCRIPT supervise"; }\n'
                'server_is_running() { pid_file_matches "$CHILD_PID_FILE" "$SERVER_PY"; }\n'
                'process_pids() { return 0; }\n',
                encoding="utf-8",
            )
            fixed_status = mihui_server.get_mihui_service_repair_status(app_dir)

        self.assertTrue(old_status["managed"])
        self.assertTrue(old_status["repairRequired"])
        self.assertTrue(fixed_status["managed"])
        self.assertFalse(fixed_status["repairRequired"])

    def test_mihui_repair_replaces_owned_service_and_schedules_restart(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            init_script = app_dir / "S99mihui"
            init_script.write_text(
                '#!/bin/sh\nMIHUI_INIT_OWNER="KiMorev/MihUI"\nold-service\n', encoding="utf-8"
            )
            env_text = f'MIHUI_INIT_SCRIPT="{init_script}"\nMIHUI_PORT=9878\n'
            (app_dir / "mihui.env").write_text(env_text, encoding="utf-8")
            template_dir = app_dir / "www" / "cgi-bin"
            template_dir.mkdir(parents=True)
            (template_dir / "mihui-service").write_text(
                '#!/bin/sh\nMIHUI_INIT_OWNER="KiMorev/MihUI"\nAPP_DIR=__MIHUI_APP_DIR__\n',
                encoding="utf-8",
            )

            with mock.patch.object(mihui_server, "schedule_mihui_restart") as restart:
                backup = mihui_server.repair_mihui_service(app_dir)

            rendered = init_script.read_text(encoding="utf-8")
            self.assertIn(f"APP_DIR={mihui_server.shlex.quote(str(app_dir.resolve()))}", rendered)
            self.assertNotIn("__MIHUI_APP_DIR__", rendered)
            if os.name != "nt":
                self.assertTrue(init_script.stat().st_mode & 0o111)
            self.assertTrue((app_dir / "backups" / backup).is_file())
            self.assertEqual((app_dir / "mihui.env").read_text(encoding="utf-8"), env_text)
        restart.assert_called_once_with(app_dir)

    def test_mihui_repair_endpoint_runs_fixed_operation(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server, "repair_mihui_service", return_value="S99mihui-backup.bak"
                ) as repair:
                    status, result = self.post_json(
                        server,
                        "/api/mihui/repair",
                        {},
                        headers={"X-Mihui-Action": "mihui-repair"},
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 202)
        self.assertTrue(result["ok"])
        self.assertEqual(result["backup"], "S99mihui-backup.bak")
        repair.assert_called_once_with(app_dir)

    def test_schedule_mihui_restart_uses_owned_init_script(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            init_script = app_dir / "S99mihui"
            init_script.write_text(
                '#!/bin/sh\nMIHUI_INIT_OWNER="KiMorev/MihUI"\n', encoding="utf-8"
            )
            (app_dir / "mihui.env").write_text(
                f'MIHUI_INIT_SCRIPT="{init_script}"\n', encoding="utf-8"
            )
            with mock.patch.object(mihui_server.subprocess, "Popen") as start:
                mihui_server.schedule_mihui_restart(app_dir)

        command = start.call_args.args[0]
        self.assertEqual(command[-1], str(init_script))
        self.assertEqual(command[:2], ["/bin/sh", "-c"])
        self.assertTrue(start.call_args.kwargs["start_new_session"])

    def test_validate_mihomo_action_accepts_only_checked_release(self):
        status = {
            "components": {
                "mihomo": {"latest": "v1.19.28", "versions": ["v1.19.28", "v1.19.27"]}
            }
        }
        with mock.patch.object(mihui_server, "get_components_status", return_value=status):
            result = mihui_server.validate_component_action(
                Path("."), {"component": "mihomo", "action": "update", "target": "1.19.27"}
            )
            with self.assertRaisesRegex(ValueError, "проверенном списке релизов"):
                mihui_server.validate_component_action(
                    Path("."), {"component": "mihomo", "action": "update", "target": "1.18.0"}
                )

        self.assertEqual(result["target"], "v1.19.27")

    def test_validate_component_action_accepts_only_fixed_channel_and_maintenance_actions(self):
        channel = mihui_server.validate_component_action(
            Path("."), {"component": "xkeen", "action": "channel", "target": "Beta"}
        )
        restart = mihui_server.validate_component_action(
            Path("."), {"component": "mihomo", "action": "restart"}
        )
        geo_update = mihui_server.validate_component_action(
            Path("."), {"component": "xkeen", "action": "geo-update"}
        )
        with self.assertRaisesRegex(ValueError, "Некорректный канал обновлений XKeen"):
            mihui_server.validate_component_action(
                Path("."), {"component": "xkeen", "action": "channel", "target": "nightly"}
            )
        with self.assertRaisesRegex(ValueError, "Выбор целевой версии Mihomo не поддерживается"):
            mihui_server.validate_component_action(
                Path("."), {"component": "mihomo", "action": "restart", "target": "shell"}
            )

        self.assertEqual(channel["target"], "beta")
        self.assertEqual(restart["action"], "restart")
        self.assertEqual(geo_update["action"], "geo-update")

    def test_validate_all_component_update_uses_only_available_checked_versions(self):
        status = {
            "components": {
                "xkeen": {"updateAvailable": True, "latest": "2.0.1"},
                "mihomo": {"updateAvailable": True, "latest": "v1.19.29"},
            }
        }
        with mock.patch.object(
            mihui_server, "get_components_status", return_value=status
        ) as get_status:
            result = mihui_server.validate_component_action(
                Path("."), {"component": "all", "action": "update"}
            )

        get_status.assert_called_once_with(Path("."), force=True)
        self.assertEqual(
            result["updates"],
            [
                {"component": "xkeen", "target": ""},
                {"component": "mihomo", "target": "v1.19.29"},
            ],
        )
        with self.assertRaisesRegex(ValueError, "не поддерживается для всех компонентов сразу"):
            mihui_server.validate_component_action(
                Path("."), {"component": "all", "action": "restart"}
            )

    def test_run_all_component_updates_runs_checked_components_in_order(self):
        updates = [
            {"component": "xkeen", "target": ""},
            {"component": "mihomo", "target": "v1.19.29"},
        ]
        with mock.patch.object(
            mihui_server, "run_xkeen_component_action"
        ) as xkeen_update, mock.patch.object(
            mihui_server, "run_mihomo_component_update"
        ) as mihomo_update:
            mihui_server.run_all_component_updates(Path("."), updates)

        xkeen_update.assert_called_once_with(Path("."), "update")
        mihomo_update.assert_called_once_with(Path("."), "v1.19.29")

    def test_xkeen_channel_switch_uses_single_native_update(self):
        version_info = [
            {"installed": True, "version": "2.0.1", "channel": "Beta"},
            {"installed": True, "version": "2.0", "channel": "Stable"},
        ]
        with mock.patch.object(
            mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"
        ), mock.patch.object(
            mihui_server, "get_xkeen_service_status", return_value={"state": "ok"}
        ), mock.patch.object(
            mihui_server, "get_xkeen_version_info", side_effect=version_info
        ), mock.patch.object(
            mihui_server, "run_component_command", return_value=(0, "ok")
        ) as run:
            mihui_server.run_xkeen_component_action(Path("."), "channel", "stable")

        self.assertEqual(
            run.call_args_list,
            [
                mock.call(["/opt/bin/xkeen", "-channel"], input_text="1\n", timeout=180),
                mock.call(["/opt/bin/xkeen", "-uk", "auto"], input_text="1\n", timeout=600),
            ],
        )

    def test_xkeen_channel_switch_reverts_channel_without_restoring_stale_backup(self):
        with mock.patch.object(mihui_server, "find_xkeen_binary", return_value="xkeen"), \
                mock.patch.object(mihui_server, "get_xkeen_service_status", return_value={"state": "ok"}), \
                mock.patch.object(mihui_server, "get_xkeen_version_info", side_effect=[
                    {"version": "2.1", "channel": "Beta"}, {"version": "2.1", "channel": "Stable"}, {"version": "2.1", "channel": "Beta"}
                ]), mock.patch.object(mihui_server, "run_component_command", side_effect=[
                    (0, "ok"), (1, "Ошибка при создании резервной копии XKeen"), (0, "ok")
                ]) as run:
            with self.assertRaisesRegex(RuntimeError, "резервную копию XKeen"):
                mihui_server.run_xkeen_component_action(Path("."), "channel", "stable")
        self.assertEqual([call.args[0][1] for call in run.call_args_list], ["-channel", "-uk", "-channel"])

    def test_xkeen_maintenance_uses_only_restart_and_geo_commands(self):
        with mock.patch.object(
            mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"
        ), mock.patch.object(
            mihui_server, "get_xkeen_service_status", return_value={"state": "ok"}
        ), mock.patch.object(
            mihui_server, "run_component_command", return_value=(0, "ok")
        ) as run:
            mihui_server.run_xkeen_maintenance_action(Path("."), "restart")
            mihui_server.run_xkeen_maintenance_action(Path("."), "geo-update")

        self.assertEqual(
            run.call_args_list,
            [
                mock.call(["/opt/bin/xkeen", "-restart"], input_text=None, timeout=180),
                mock.call(["/opt/bin/xkeen", "-ug"], input_text=None, timeout=600),
            ],
        )

    def test_mihomo_maintenance_uses_native_restart_and_geo_fallback(self):
        not_found = urllib.error.HTTPError("http://mihomo/upgrade/geo", 404, "not found", {}, None)
        with mock.patch.object(
            mihui_server, "find_mihomo_binary", return_value="/opt/sbin/mihomo"
        ), mock.patch.object(
            mihui_server, "get_mihomo_service_status", return_value={"state": "ok"}
        ), mock.patch.object(
            mihui_server, "mihomo_api_request", side_effect=[{}, not_found, {}]
        ) as request:
            mihui_server.run_mihomo_maintenance_action(Path("."), "restart")
            mihui_server.run_mihomo_maintenance_action(Path("."), "geo-update")

        payload = {"path": "", "payload": ""}
        self.assertEqual(
            request.call_args_list,
            [
                mock.call(Path("."), "/restart", method="POST", payload=payload, timeout=30),
                mock.call(Path("."), "/upgrade/geo", method="POST", payload=payload, timeout=180),
                mock.call(Path("."), "/configs/geo", method="POST", payload=payload, timeout=180),
            ],
        )

    def test_mihomo_update_uses_fixed_xkeen_command_and_version_input(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            binary = app_dir / "mihomo"
            binary.write_bytes(b"current-binary")
            versions = [
                {"installed": True, "version": "1.19.27", "binary": str(binary)},
                {"installed": True, "version": "1.19.28", "binary": str(binary)},
            ]
            with mock.patch.object(
                mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"
            ), mock.patch.object(
                mihui_server, "read_mihomo_binary_version", side_effect=versions
            ), mock.patch.object(
                mihui_server,
                "get_mihomo_service_status",
                return_value={"state": "error"},
            ), mock.patch.object(
                mihui_server, "run_component_command", return_value=(0, "installed")
            ) as run:
                mihui_server.run_mihomo_component_update(app_dir, "v1.19.28")

        run.assert_called_once_with(
            ["/opt/bin/xkeen", "-um"],
            input_text="9\nv1.19.28\n",
        )

    def test_xkeen_update_rolls_back_when_health_check_fails(self):
        service_states = [{"state": "ok"}, {"state": "error"}, {"state": "ok"}]
        backup_name = "2026-12-13_17-20_xkeen_v2.1"
        backup_dir = Path("backups")
        with mock.patch.object(
            mihui_server, "find_xkeen_binary", return_value="/opt/bin/xkeen"
        ), mock.patch.object(
            mihui_server, "get_xkeen_service_status", side_effect=service_states
        ), mock.patch.object(
            mihui_server,
            "get_xkeen_version_info",
            return_value={"installed": True, "version": "2.1", "channel": "Stable"},
        ), mock.patch.object(mihui_server, "xkeen_backup_candidates", side_effect=[
            (backup_dir, []), (backup_dir, [backup_name]), (backup_dir, [backup_name])
        ]), mock.patch.object(mihui_server, "xkeen_backup_identity", return_value={"version": "2.1", "channel": "Stable"}), mock.patch.object(
            mihui_server, "cached_xkeen_update_target", return_value={}
        ), mock.patch.object(
            mihui_server, "run_component_command", side_effect=[
                (0, "Резервная копия XKeen создана: 2026-12-13_17-20_xkeen_v2.1"), (0, ""), (0, ""), (0, "ok"), (0, "ok")
            ]
        ) as run:
            with self.assertRaisesRegex(RuntimeError, "не запустился"):
                mihui_server.run_xkeen_component_action(Path("."), "update")

        self.assertEqual(
            run.call_args_list,
            [
                mock.call(["/opt/bin/xkeen", "-uk", "auto"], input_text="1\n", timeout=600),
                mock.call(["sh", "-n", str(backup_dir / backup_name / "xkeen")], input_text=None, timeout=15),
                mock.call(["sh", "-n", str(backup_dir / backup_name / "_xkeen/import.sh")], input_text=None, timeout=15),
                mock.call(["/opt/bin/xkeen", "-kbr"], input_text="1\n", timeout=180),
                mock.call(["/opt/bin/xkeen", "-start"], input_text=None, timeout=180),
            ],
        )

    def test_save_checked_config_rejects_invalid_config_without_writing(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("original\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            with mock.patch.object(
                mihui_server,
                "check_mihomo_config",
                return_value={"ok": False, "available": True, "message": "invalid yaml"},
            ):
                result = mihui_server.save_checked_config(app_dir, "broken\n")

            self.assertFalse(result["ok"])
            self.assertEqual(config_path.read_text(encoding="utf-8"), "original\n")
            self.assertFalse((app_dir / "backups").exists())

    def test_save_checked_config_rejects_stale_revision_without_writing(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("current\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            with mock.patch.object(mihui_server, "check_mihomo_config") as check:
                result = mihui_server.save_checked_config(
                    app_dir,
                    "updated\n",
                    expected_revision=mihui_server.config_revision("older\n"),
                )

            self.assertFalse(result["ok"])
            self.assertEqual(result["stage"], "conflict")
            self.assertEqual(config_path.read_text(encoding="utf-8"), "current\n")
            self.assertFalse((app_dir / "backups").exists())
            check.assert_not_called()

    def test_mihomo_config_check_uses_writable_home_directory(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{app_dir / "config.yaml"}"\n', encoding="utf-8"
            )
            completed = mihui_server.subprocess.CompletedProcess([], 0, stdout=b"")
            with mock.patch.object(
                mihui_server, "find_mihomo_binary", return_value="/opt/sbin/mihomo"
            ), mock.patch.object(
                mihui_server.subprocess, "run", return_value=completed
            ) as run:
                result = mihui_server.check_mihomo_config(app_dir, "mixed-port: 7890\n")

        self.assertTrue(result["ok"])
        run.assert_called_once_with(
            [
                "/opt/sbin/mihomo",
                "-t",
                "-d",
                str(app_dir),
                "-f",
                mock.ANY,
            ],
            stdout=mihui_server.subprocess.PIPE,
            stderr=mihui_server.subprocess.STDOUT,
            timeout=45,
            check=False,
        )

    def test_save_checked_config_writes_when_check_is_unavailable(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("original\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            check = {"ok": True, "available": False, "message": "check skipped"}
            with mock.patch.object(mihui_server, "check_mihomo_config", return_value=check), mock.patch.object(
                mihui_server, "reload_mihomo", return_value={"ok": True}
            ):
                result = mihui_server.save_checked_config(app_dir, "updated\n")

            self.assertTrue(result["ok"])
            self.assertTrue(result["applied"])
            self.assertEqual(result["check"], check)
            self.assertEqual(config_path.read_text(encoding="utf-8"), "updated\n")
            self.assertEqual(len(list((app_dir / "backups").glob("config-*.yaml"))), 1)

    def test_save_checked_config_restores_previous_file_after_confirmed_reload_failure(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("original\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            reloads = [
                {"ok": False, "uncertain": False, "stage": "apply", "message": "rejected"},
                {"ok": True, "verified": True},
            ]
            with mock.patch.object(
                mihui_server, "check_mihomo_config", return_value={"ok": True, "available": True}
            ), mock.patch.object(mihui_server, "reload_mihomo", side_effect=reloads) as reload_mihomo:
                result = mihui_server.save_checked_config(app_dir, "updated\n")

            self.assertFalse(result["ok"])
            self.assertFalse(result["saved"])
            self.assertTrue(result["rolledBack"])
            self.assertTrue(result["rollback"]["reload"]["ok"])
            self.assertEqual(config_path.read_text(encoding="utf-8"), "original\n")
            self.assertEqual(reload_mihomo.call_count, 2)

    def test_save_checked_config_keeps_saved_file_when_reload_result_is_uncertain(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("original\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            with mock.patch.object(
                mihui_server, "check_mihomo_config", return_value={"ok": True, "available": True}
            ), mock.patch.object(
                mihui_server,
                "reload_mihomo",
                return_value={"ok": False, "uncertain": True, "stage": "verify", "message": "timeout"},
            ) as reload_mihomo:
                result = mihui_server.save_checked_config(app_dir, "updated\n")

            self.assertFalse(result["ok"])
            self.assertTrue(result["saved"])
            self.assertTrue(result["uncertain"])
            self.assertFalse(result.get("rolledBack", False))
            self.assertEqual(config_path.read_text(encoding="utf-8"), "updated\n")
            reload_mihomo.assert_called_once_with(app_dir, config_path)

    def test_reload_mihomo_confirms_service_and_config_path(self):
        config_path = Path("/opt/etc/mihomo/config.yaml")
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            side_effect=[
                {"path": str(config_path)},
                {},
                {"version": "1.19.12"},
                {"path": str(config_path)},
            ],
        ) as request:
            result = mihui_server.reload_mihomo(Path("."), config_path)

        self.assertTrue(result["ok"])
        self.assertTrue(result["verified"])
        self.assertTrue(result["pathConfirmed"])
        self.assertEqual(result["version"], "1.19.12")
        self.assertEqual(
            request.call_args_list,
            [
                mock.call(Path("."), "/configs", timeout=5),
                mock.call(
                    Path("."),
                    "/configs?force=true",
                    method="PUT",
                    payload={"path": str(config_path)},
                    timeout=10,
                ),
                mock.call(Path("."), "/version", timeout=5),
                mock.call(Path("."), "/configs", timeout=5),
            ],
        )

    def test_reload_mihomo_accepts_healthy_config_response_without_path(self):
        config_path = Path("/opt/etc/mihomo/config.yaml")
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            side_effect=[
                {"mode": "rule"},
                {},
                {"version": "1.19.29"},
                {"mode": "rule"},
            ],
        ):
            result = mihui_server.reload_mihomo(Path("."), config_path)

        self.assertTrue(result["ok"])
        self.assertTrue(result["verified"])
        self.assertFalse(result["pathConfirmed"])
        self.assertEqual(result["path"], str(config_path))
        self.assertEqual(result["version"], "1.19.29")

    def test_reload_mihomo_rejects_different_confirmed_path_after_put(self):
        config_path = Path("/opt/etc/mihomo/config.yaml")
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            side_effect=[
                {},
                {},
                {"version": "1.19.29"},
                {"path": "/opt/etc/mihomo/other.yaml"},
            ],
        ):
            result = mihui_server.reload_mihomo(Path("."), config_path)

        self.assertFalse(result["ok"])
        self.assertTrue(result["uncertain"])
        self.assertEqual(result["stage"], "verify")

    def test_reload_mihomo_rejects_different_active_config_before_put(self):
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            return_value={"path": "/opt/etc/mihomo/other.yaml"},
        ) as request:
            result = mihui_server.reload_mihomo(Path("."), Path("/opt/etc/mihomo/config.yaml"))

        self.assertFalse(result["ok"])
        self.assertFalse(result["uncertain"])
        self.assertEqual(result["stage"], "prepare")
        request.assert_called_once_with(Path("."), "/configs", timeout=5)

    def test_config_save_endpoint_rejects_invalid_config(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("original\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server,
                    "check_mihomo_config",
                    return_value={"ok": False, "available": True, "message": "invalid yaml"},
                ):
                    status, result = self.post_json(server, "/api/config/save", {"text": "broken\n"})
            finally:
                self.stop_provider_server(server, thread)

            self.assertEqual(status, 422)
            self.assertFalse(result["ok"])
            self.assertEqual(config_path.read_text(encoding="utf-8"), "original\n")

    def test_config_endpoint_returns_revision_and_rejects_stale_save(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("current\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            server, thread = self.start_mihui_server(app_dir)
            try:
                status, loaded = self.get_json(server, "/api/config")
                with mock.patch.object(mihui_server, "check_mihomo_config") as check:
                    save_status, result = self.post_json(
                        server,
                        "/api/config/save",
                        {
                            "text": "updated\n",
                            "expectedRevision": mihui_server.config_revision("older\n"),
                        },
                    )
            finally:
                self.stop_provider_server(server, thread)

            self.assertEqual(status, 200)
            self.assertEqual(loaded["revision"], mihui_server.config_revision("current\n"))
            self.assertEqual(save_status, 409)
            self.assertEqual(result["stage"], "conflict")
            self.assertEqual(config_path.read_text(encoding="utf-8"), "current\n")
            check.assert_not_called()

    def test_backup_restore_rejects_invalid_backup_without_writing(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("original\n", encoding="utf-8")
            backup_dir = app_dir / "backups"
            backup_dir.mkdir()
            (backup_dir / "config-test.yaml").write_text("broken\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\nMIHUI_BACKUP_DIR="{backup_dir}"\n',
                encoding="utf-8",
            )
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server,
                    "check_mihomo_config",
                    return_value={"ok": False, "available": True, "message": "invalid yaml"},
                ):
                    status, result = self.post_json(
                        server, "/api/backups/restore", {"name": "config-test.yaml"}
                    )
            finally:
                self.stop_provider_server(server, thread)

            self.assertEqual(status, 422)
            self.assertFalse(result["ok"])
            self.assertEqual(config_path.read_text(encoding="utf-8"), "original\n")

    def test_restore_checked_backup_rolls_back_after_confirmed_reload_failure(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("current\n", encoding="utf-8")
            backup_dir = app_dir / "backups"
            backup_dir.mkdir()
            selected_backup = backup_dir / "config-test.yaml"
            selected_backup.write_text("restored\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\nMIHUI_BACKUP_DIR="{backup_dir}"\n',
                encoding="utf-8",
            )
            reloads = [
                {"ok": False, "uncertain": False, "stage": "apply", "message": "rejected"},
                {"ok": True, "verified": True},
            ]
            with mock.patch.object(
                mihui_server, "check_mihomo_config", return_value={"ok": True, "available": True}
            ), mock.patch.object(mihui_server, "reload_mihomo", side_effect=reloads) as reload_mihomo:
                result = mihui_server.restore_checked_backup(app_dir, selected_backup)

            self.assertFalse(result["ok"])
            self.assertTrue(result["rolledBack"])
            self.assertEqual(config_path.read_text(encoding="utf-8"), "current\n")
            self.assertEqual(result["revision"], mihui_server.config_revision("current\n"))
            self.assertEqual(reload_mihomo.call_count, 2)

    def test_restore_checked_backup_rejects_stale_revision_without_writing(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("current\n", encoding="utf-8")
            selected_backup = app_dir / "config-test.yaml"
            selected_backup.write_text("restored\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            with mock.patch.object(mihui_server, "check_mihomo_config") as check:
                result = mihui_server.restore_checked_backup(
                    app_dir,
                    selected_backup,
                    expected_revision=mihui_server.config_revision("older\n"),
                )

            self.assertFalse(result["ok"])
            self.assertEqual(result["stage"], "conflict")
            self.assertEqual(config_path.read_text(encoding="utf-8"), "current\n")
            check.assert_not_called()

    def test_restore_checked_backup_keeps_file_when_reload_is_uncertain(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text("current\n", encoding="utf-8")
            backup_dir = app_dir / "backups"
            backup_dir.mkdir()
            selected_backup = backup_dir / "config-test.yaml"
            selected_backup.write_text("restored\n", encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\nMIHUI_BACKUP_DIR="{backup_dir}"\n',
                encoding="utf-8",
            )
            with mock.patch.object(
                mihui_server, "check_mihomo_config", return_value={"ok": True, "available": True}
            ), mock.patch.object(
                mihui_server,
                "reload_mihomo",
                return_value={"ok": False, "uncertain": True, "stage": "verify", "message": "timeout"},
            ):
                result = mihui_server.restore_checked_backup(app_dir, selected_backup)

            self.assertFalse(result["ok"])
            self.assertTrue(result["restored"])
            self.assertTrue(result["uncertain"])
            self.assertEqual(config_path.read_text(encoding="utf-8"), "restored\n")

    def test_is_loopback_address(self):
        self.assertTrue(mihui_server.is_loopback_address("127.0.0.1"))
        self.assertTrue(mihui_server.is_loopback_address("127.10.0.2"))
        self.assertTrue(mihui_server.is_loopback_address("::1"))
        self.assertFalse(mihui_server.is_loopback_address("192.168.1.2"))

    def test_normalize_current_group_selections_keeps_selected_proxy_details(self):
        groups = mihui_server.normalize_current_group_selections(
            {
                "Proxy": {"name": "Proxy", "type": "Selector", "now": "node-a", "all": ["node-a", "DIRECT"]},
                "node-a": {
                    "name": "node-a",
                    "type": "Vmess",
                    "alive": True,
                    "udp": True,
                    "history": [{"delay": 97}],
                },
            }
        )

        self.assertEqual(len(groups), 1)
        self.assertEqual(groups[0]["name"], "Proxy")
        self.assertEqual(groups[0]["now"], "node-a")
        self.assertEqual(groups[0]["all"], ["node-a", "DIRECT"])
        self.assertEqual(groups[0]["selected"]["type"], "Vmess")
        self.assertTrue(groups[0]["selected"]["alive"])
        self.assertEqual(groups[0]["selected"]["delay"], 97)

    def test_select_proxy_group_checks_option_and_confirms_selection(self):
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            side_effect=[
                {"name": "Proxy", "type": "Selector", "now": "node-a", "all": ["node-a", "node-b"]},
                {},
                {"name": "Proxy", "type": "Selector", "now": "node-b", "all": ["node-a", "node-b"]},
            ],
        ) as request:
            result = mihui_server.select_proxy_group(Path("."), "Proxy", "node-b")

        self.assertTrue(result["ok"])
        self.assertTrue(result["changed"])
        self.assertEqual(result["now"], "node-b")
        self.assertEqual(
            request.call_args_list,
            [
                mock.call(Path("."), "/proxies/Proxy"),
                mock.call(Path("."), "/proxies/Proxy", method="PUT", payload={"name": "node-b"}),
                mock.call(Path("."), "/proxies/Proxy"),
            ],
        )

    def test_group_select_endpoint_rejects_non_select_group(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server,
                    "mihomo_api_request",
                    return_value={"name": "Auto", "type": "URLTest", "now": "node-a", "all": ["node-a"]},
                ):
                    status, result = self.post_json(
                        server, "/api/groups/select", {"group": "Auto", "name": "node-a"}
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 422)
        self.assertFalse(result["ok"])
        self.assertEqual(result["message"], "Группа не поддерживает ручной выбор ноды")

    def test_resource_monitor_settings_are_validated_and_persisted(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = mihui_server.default_resource_monitor_settings()
            settings["intervalSeconds"] = 120
            settings["latencyThresholdMs"] = 400
            settings["proactiveLatencyThresholdMs"] = 250
            settings["minimumLatencyImprovementMs"] = 100
            settings["services"]["youtube"]["sources"] = ["FASTEST", "FALLBACK"]

            validated = mihui_server.validate_resource_monitor_settings(settings)
            mihui_server.save_resource_monitor_settings(app_dir, validated)

            self.assertEqual(mihui_server.load_resource_monitor_settings(app_dir), validated)
            self.assertEqual(validated["services"]["ai"]["group"], "AI")
            self.assertEqual(validated["services"]["instagram"]["group"], "INSTAGRAM")
            self.assertEqual(validated["services"]["youtube"]["sources"], ["FASTEST", "FALLBACK"])
            self.assertEqual(validated["services"]["tiktok"]["group"], "TIKTOK")
            self.assertTrue(validated["proactiveSwitchEnabled"])

            invalid = dict(settings)
            invalid["intervalSeconds"] = 30
            with self.assertRaises(ValueError):
                mihui_server.validate_resource_monitor_settings(invalid)

            invalid = dict(settings)
            invalid["proactiveLatencyThresholdMs"] = 400
            with self.assertRaises(ValueError):
                mihui_server.validate_resource_monitor_settings(invalid)

            only_youtube = mihui_server.default_resource_monitor_settings()
            only_youtube["enabled"] = True
            for key, service in only_youtube["services"].items():
                service["enabled"] = key == "youtube"
            validated = mihui_server.validate_resource_monitor_settings(only_youtube)
            self.assertTrue(validated["services"]["youtube"]["enabled"])
            self.assertFalse(validated["services"]["telegram"]["enabled"])

            none_enabled = mihui_server.default_resource_monitor_settings()
            none_enabled["enabled"] = True
            for service in none_enabled["services"].values():
                service["enabled"] = False
            with self.assertRaises(ValueError):
                mihui_server.validate_resource_monitor_settings(none_enabled)

    def test_resource_monitor_adds_instagram_disabled_to_saved_legacy_settings(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = mihui_server.default_resource_monitor_settings()
            settings["services"].pop("instagram")
            settings["services"].pop("twitter")
            settings["services"].pop("tiktok")
            mihui_server.write_json_atomic(
                mihui_server.resource_monitor_settings_path(app_dir),
                settings,
            )

            loaded = mihui_server.load_resource_monitor_settings(app_dir)

        self.assertFalse(loaded["services"]["tiktok"]["enabled"])
        self.assertEqual(loaded["services"]["tiktok"]["group"], "TIKTOK")
        self.assertFalse(loaded["services"]["twitter"]["enabled"])
        self.assertEqual(loaded["services"]["twitter"]["group"], "TWITTER")
        self.assertFalse(loaded["services"]["instagram"]["enabled"])
        self.assertEqual(loaded["services"]["instagram"]["group"], "INSTAGRAM")
        self.assertEqual(
            mihui_server.RESOURCE_MONITOR_SERVICES["instagram"]["endpoints"],
            [{"url": "https://www.instagram.com/robots.txt", "expected": 200}],
        )

    def test_resource_monitor_history_keeps_full_day_and_boundary_states(self):
        now = 1_800_000_000
        events = [
            {"timestamp": now - 26 * 60 * 60, "service": "telegram", "type": "available"},
            {"timestamp": now - 25 * 60 * 60, "service": "youtube", "type": "available"},
        ]
        events.extend(
            {
                "timestamp": now - 23 * 60 * 60 + index * 5 * 60,
                "service": ("youtube", "telegram", "instagram", "ai")[index % 4],
                "type": "high_latency",
            }
            for index in range(240)
        )

        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            path = mihui_server.resource_monitor_log_path(app_dir)
            path.write_text(
                "\n".join(json.dumps(event) for event in events) + "\n",
                encoding="utf-8",
            )
            with mock.patch.object(mihui_server, "RESOURCE_MONITOR_LOG_MAX_BYTES", 1), mock.patch.object(
                mihui_server,
                "RESOURCE_MONITOR_LOG_PRUNE_INTERVAL_SECONDS",
                0,
            ), mock.patch.object(mihui_server.time, "time", return_value=now):
                mihui_server.append_resource_monitor_event(
                    app_dir,
                    "youtube",
                    "available",
                    "YouTube доступен",
                )

            loaded = mihui_server.read_resource_monitor_events(app_dir, now=now)

        self.assertEqual(len(loaded), 243)
        self.assertEqual(loaded[0]["service"], "telegram")
        self.assertEqual(loaded[1]["service"], "youtube")
        self.assertEqual(loaded[-1]["type"], "available")

    def test_resource_monitor_records_initial_available_state_once(self):
        now = 1_800_000_000
        settings = mihui_server.default_resource_monitor_settings()
        runtime = mihui_server.default_resource_monitor_runtime()
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True},
        }

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            return_value={"ok": True, "delay": 42, "message": ""},
        ), mock.patch.object(mihui_server.time, "time", return_value=now):
            app_dir = Path(temp_dir)
            mihui_server.run_resource_monitor_service(app_dir, settings, runtime, "youtube", proxies)
            mihui_server.run_resource_monitor_service(app_dir, settings, runtime, "youtube", proxies)
            events = mihui_server.read_resource_monitor_events(app_dir, now=now)

        self.assertTrue(runtime["services"]["youtube"]["historyInitialized"])
        self.assertEqual([event["type"] for event in events], ["available"])

    def test_whitelist_monitor_settings_are_validated_and_persisted(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = mihui_server.default_whitelist_monitor_settings()
            settings["enabled"] = True
            settings["actionMode"] = "suggest"
            settings["intervalSeconds"] = 120
            settings["proxyGroup"] = "FASTEST"

            validated = mihui_server.validate_whitelist_monitor_settings(settings)
            mihui_server.save_whitelist_monitor_settings(app_dir, validated)

            self.assertEqual(mihui_server.load_whitelist_monitor_settings(app_dir), validated)
            self.assertEqual(validated["actionMode"], "suggest")
            self.assertFalse(validated["yandexRelayEnabled"])
            self.assertEqual(len(validated["positiveEndpoints"]), 2)
            self.assertEqual(len(validated["controlEndpoints"]), 3)

            invalid = mihui_server.default_whitelist_monitor_settings()
            invalid["positiveEndpoints"][0]["url"] = "http://ya.ru/"
            with self.assertRaises(ValueError):
                mihui_server.validate_whitelist_monitor_settings(invalid)

            invalid = mihui_server.default_whitelist_monitor_settings()
            invalid["controlEndpoints"][1]["enabled"] = False
            invalid["controlEndpoints"][2]["enabled"] = False
            with self.assertRaises(ValueError):
                mihui_server.validate_whitelist_monitor_settings(invalid)

            invalid = mihui_server.default_whitelist_monitor_settings()
            invalid["actionMode"] = "replace"
            with self.assertRaises(ValueError):
                mihui_server.validate_whitelist_monitor_settings(invalid)

    def test_dns_lab_settings_are_validated_and_persisted(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = {"enabled": True, "intervalSeconds": 120, "timeoutMs": 5000}
            validated = mihui_server.validate_dns_lab_settings(settings)
            mihui_server.save_dns_lab_settings(app_dir, validated)

            self.assertEqual(mihui_server.load_dns_lab_settings(app_dir), validated)
            with self.assertRaises(ValueError):
                mihui_server.validate_dns_lab_settings({**settings, "intervalSeconds": 30})
            with self.assertRaises(ValueError):
                mihui_server.validate_dns_lab_settings({**settings, "timeoutMs": 11000})

    def test_dns_lab_requires_repeated_failures_on_unstable_link(self):
        failed = {"ok": False, "error": {"category": "timeout"}}
        probes = {
            "plain": [
                {**failed, "id": "system", "transport": "udp"},
                {**failed, "id": "system", "transport": "tcp"},
                {**failed, "id": "cloudflare", "transport": "udp"},
                {**failed, "id": "cloudflare", "transport": "tcp"},
            ],
            "encrypted": [
                {**failed, "id": "cloudflare", "transport": "dot"},
                {**failed, "id": "cloudflare", "transport": "doh"},
            ],
        }

        first = mihui_server.classify_dns_lab_cycle(
            probes,
            mihui_server.default_dns_lab_runtime(),
        )
        second = mihui_server.classify_dns_lab_cycle(
            probes,
            {**mihui_server.default_dns_lab_runtime(), **first},
        )

        self.assertEqual(first["rawState"], "link_unstable")
        self.assertEqual(first["state"], "observing")
        self.assertEqual(second["state"], "link_unstable")
        self.assertEqual(second["consecutiveUnstable"], 2)

    def test_dns_lab_distinguishes_selective_dot_failure_from_link_loss(self):
        ok = {"ok": True}
        failed = {"ok": False, "error": {"category": "no_route"}}
        probes = {
            "plain": [
                {**ok, "id": "system", "transport": "udp"},
                {**ok, "id": "system", "transport": "tcp"},
                *[
                    {**ok, "id": target, "transport": protocol}
                    for target in ("yandex", "cloudflare", "google")
                    for protocol in ("udp", "tcp")
                ],
            ],
            "encrypted": [
                {**failed, "id": "cloudflare", "transport": "dot"},
                {**failed, "id": "google", "transport": "dot"},
                {**ok, "id": "cloudflare", "transport": "doh"},
                {**ok, "id": "google", "transport": "doh"},
            ],
        }

        result = mihui_server.classify_dns_lab_cycle(
            probes,
            {**mihui_server.default_dns_lab_runtime(), "rawState": "selective", "consecutiveRawState": 1},
        )

        self.assertEqual(result["state"], "selective")
        self.assertEqual(result["counts"]["dotOk"], 0)
        self.assertEqual(result["counts"]["dohOk"], 2)

    def test_dns_lab_distinguishes_upstream_tcp_limit_from_listener_failure(self):
        ok = {"ok": True}
        timeout = {"ok": False, "error": {"category": "timeout"}}
        probes = {
            "plain": [
                {**ok, "id": "system", "transport": "udp"},
                {**timeout, "id": "system", "transport": "tcp", "connected": True, "failureStage": "response"},
                *[
                    {**ok, "id": target, "transport": protocol}
                    for target in ("yandex", "cloudflare", "google")
                    for protocol in ("udp", "tcp")
                ],
            ],
            "encrypted": [
                *[
                    {**ok, "id": target, "transport": protocol}
                    for target in ("cloudflare", "google")
                    for protocol in ("dot", "doh")
                ],
            ],
        }

        result = mihui_server.classify_dns_lab_cycle(
            probes,
            {**mihui_server.default_dns_lab_runtime(), "rawState": "upstream_limited", "consecutiveRawState": 1},
        )

        self.assertEqual(result["state"], "upstream_limited")
        self.assertIn("upstream", result["message"])
        self.assertEqual(result["consecutiveDnsIssue"], 1)

    def test_dns_lab_tcp_probe_records_accepted_connection_before_timeout(self):
        stream = mock.MagicMock()
        stream.recv.side_effect = mihui_server.socket.timeout("timed out")
        context = mock.MagicMock()
        context.__enter__.return_value = stream

        with mock.patch.object(mihui_server.socket, "create_connection", return_value=context):
            result = mihui_server.probe_dns_lab_plain(
                {"id": "system", "label": "Системный DNS", "address": "127.0.0.1"},
                "tcp",
                100,
            )

        self.assertFalse(result["ok"])
        self.assertTrue(result["connected"])
        self.assertEqual(result["failureStage"], "response")
        self.assertEqual(result["error"]["category"], "timeout")

    def test_dns_lab_decodes_chunked_doh_payload(self):
        body = b"4\r\n{\"St\r\n8\r\natus\":0}\r\n0\r\n\r\n"

        decoded = mihui_server.decode_http_chunked_body(body)

        self.assertEqual(decoded, b'{"Status":0}')

    def test_dns_lab_cycle_logs_sanitized_config_and_whitelist_context(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            config_path.write_text(
                "dns:\n"
                "  enable: true\n"
                "  nameserver:\n"
                "    - https://user:secret@dns.example.test/dns-query\n"
                "  fallback:\n"
                "    - tls://dns.example.test:853\n",
                encoding="utf-8",
            )
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            probes = {
                "plain": [
                    {"id": "system", "transport": "udp", "ok": True},
                    {"id": "system", "transport": "tcp", "ok": True},
                    *[
                        {"id": target, "transport": protocol, "ok": True}
                        for target in ("yandex", "cloudflare", "google")
                        for protocol in ("udp", "tcp")
                    ],
                ],
                "encrypted": [
                    {"id": "cloudflare", "transport": "dot", "ok": True},
                    {"id": "cloudflare", "transport": "doh", "ok": True},
                    {"id": "google", "transport": "dot", "ok": True},
                    {"id": "google", "transport": "doh", "ok": True},
                ],
            }
            whitelist = {"state": "active", "fallbackActive": True}
            with mock.patch.object(
                mihui_server, "run_dns_lab_network_probes", return_value=probes
            ), mock.patch.object(
                mihui_server, "get_dns_lab_whitelist_context", return_value=whitelist
            ), mock.patch.object(
                mihui_server, "get_dns_lab_services", return_value={"mihomo": {"state": "ok"}}
            ), mock.patch.object(
                mihui_server, "get_dns_port_listeners", return_value={"available": True, "listeners": []}
            ), mock.patch.object(
                mihui_server, "get_dns_lab_system_health", return_value={"hostname": "router"}
            ):
                event = mihui_server.run_dns_lab_cycle(app_dir)

            stored = mihui_server.read_dns_lab_events(app_dir)
            serialized = json.dumps(event)

        self.assertEqual(event["state"], "healthy")
        self.assertEqual(event["whitelist"]["state"], "active")
        self.assertEqual(event["routeContext"], "system")
        self.assertEqual(event["config"]["upstreams"]["nameserver"], 1)
        self.assertEqual(event["config"]["transports"], {"https": 1, "tls": 1})
        self.assertNotIn("secret", serialized)
        self.assertNotIn("dns.example.test", serialized)
        self.assertEqual(len(stored), 1)

    def test_dns_lab_manual_check_is_available_while_periodic_mode_is_disabled(self):
        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server.threading, "Thread"
        ) as thread_class:
            app_dir = Path(temp_dir)
            with mihui_server.dns_lab_state_lock:
                mihui_server.dns_lab_job_state.update(
                    {"running": False, "startedAt": None, "finishedAt": None, "error": ""}
                )
            result = mihui_server.start_dns_lab_check(app_dir)
            with mihui_server.dns_lab_state_lock:
                mihui_server.dns_lab_job_state["running"] = False

        self.assertTrue(result["ok"])
        thread_class.return_value.start.assert_called_once_with()

    def test_whitelist_domain_list_parser_validates_and_deduplicates(self):
        domains = mihui_server.parse_whitelist_domain_list(
            "# source\nExample.com\nexample.com\nпример.рф\n",
            minimum=2,
            maximum=10,
        )

        self.assertEqual(domains, ["example.com", "xn--e1afmkfd.xn--p1ai"])
        with self.assertRaisesRegex(ValueError, "строке 2"):
            mihui_server.parse_whitelist_domain_list(
                "example.com\nnot-a-domain\n",
                minimum=1,
                maximum=10,
            )

    def test_whitelist_domain_list_refresh_keeps_last_known_good_on_failure(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            domains = [f"fresh-{index}.example.com" for index in range(100)]
            with mock.patch.object(
                mihui_server,
                "fetch_whitelist_domain_list_text",
                return_value="\n".join(domains),
            ):
                refreshed = mihui_server.refresh_whitelist_domain_list(app_dir, now=1000)
            first_snapshot = mihui_server.load_whitelist_domain_list_snapshot(app_dir)

            with mock.patch.object(
                mihui_server,
                "fetch_whitelist_domain_list_text",
                return_value="only.example.com\n",
            ):
                failed = mihui_server.refresh_whitelist_domain_list(app_dir, now=2000)
            retained_snapshot = mihui_server.load_whitelist_domain_list_snapshot(app_dir)
            status = mihui_server.get_whitelist_domain_list_status(
                app_dir,
                now=1000 + mihui_server.WHITELIST_DOMAIN_STALE_SECONDS + 1,
            )

        self.assertTrue(refreshed["ok"])
        self.assertEqual(first_snapshot["domains"], domains)
        self.assertFalse(failed["ok"])
        self.assertEqual(retained_snapshot["sha256"], first_snapshot["sha256"])
        self.assertTrue(status["ready"])
        self.assertTrue(status["stale"])
        self.assertTrue(status["lastError"])

    def test_whitelist_monitor_requires_repeated_direct_failures_recovered_by_proxy(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        runtime = mihui_server.default_whitelist_monitor_runtime()
        runtime["consecutiveSuspicions"] = 2
        positive_results = {
            "allowed-ya": {"ok": True, "delay": 30, "message": ""},
            "allowed-gosuslugi": {"ok": False, "delay": None, "message": "timeout"},
        }
        control_results = {
            "control-truenetwork": {
                "direct": {"ok": False, "delay": None, "message": "timeout"},
                "proxy": {"ok": True, "delay": 90, "message": ""},
            },
            "control-neftm": {
                "direct": {"ok": False, "delay": None, "message": "timeout"},
                "proxy": {"ok": True, "delay": 95, "message": ""},
            },
            "control-selectel": {
                "direct": {"ok": True, "delay": 40, "message": ""},
                "proxy": None,
            },
        }

        result = mihui_server.classify_whitelist_monitor_results(
            settings,
            runtime,
            positive_results,
            control_results,
        )

        self.assertEqual(result["state"], "confirmed")
        self.assertEqual(result["consecutiveSuspicions"], 3)
        self.assertEqual(result["positiveDirectSuccesses"], 1)
        self.assertEqual(result["controlDirectFailures"], 2)
        self.assertEqual(result["controlProxyRecoveries"], 2)

    def test_whitelist_monitor_confirms_yandex_only_access(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        settings["yandexRelayEnabled"] = True
        runtime = mihui_server.default_whitelist_monitor_runtime()
        runtime["consecutiveSuspicions"] = 2
        result = mihui_server.classify_whitelist_monitor_results(
            settings,
            runtime,
            {"allowed-ya": {"ok": True}},
            {
                "control-truenetwork": {
                    "direct": {"ok": False},
                    "proxy": {"ok": False},
                    "yandex": {"ok": True},
                },
                "control-neftm": {
                    "direct": {"ok": False},
                    "proxy": {"ok": False},
                    "yandex": {"ok": True},
                },
                "control-selectel": {
                    "direct": {"ok": True},
                    "proxy": None,
                    "yandex": None,
                },
            },
        )

        self.assertEqual(result["state"], "confirmed")
        self.assertEqual(result["evidenceState"], "current")
        self.assertEqual(result["accessMode"], "yandex-only")
        self.assertEqual(result["controlProxyRecoveries"], 0)
        self.assertEqual(result["controlYandexRecoveries"], 2)

    def test_whitelist_monitor_keeps_previous_confirmation_during_short_inconclusive_run(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        runtime = mihui_server.default_whitelist_monitor_runtime()
        runtime.update({"state": "confirmed", "consecutiveSuspicions": 3})
        controls = {
            "control-truenetwork": {
                "direct": {"ok": False},
                "proxy": {"ok": False},
                "yandex": {"ok": False},
            },
            "control-neftm": {
                "direct": {"ok": False},
                "proxy": {"ok": False},
                "yandex": {"ok": False},
            },
            "control-selectel": {"direct": {"ok": True}, "proxy": None, "yandex": None},
        }

        first = mihui_server.classify_whitelist_monitor_results(
            settings, runtime, {"allowed-ya": {"ok": True}}, controls
        )
        runtime.update(first)
        second = mihui_server.classify_whitelist_monitor_results(
            settings, runtime, {"allowed-ya": {"ok": True}}, controls
        )
        runtime.update(second)
        third = mihui_server.classify_whitelist_monitor_results(
            settings, runtime, {"allowed-ya": {"ok": True}}, controls
        )

        self.assertEqual(first["state"], "confirmed")
        self.assertEqual(first["evidenceState"], "previous")
        self.assertEqual(second["state"], "confirmed")
        self.assertEqual(third["state"], "unknown")
        self.assertEqual(third["consecutiveInconclusive"], 3)

    def test_whitelist_monitor_requires_repeated_normal_results_before_recovery(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        runtime = mihui_server.default_whitelist_monitor_runtime()
        runtime.update({"state": "confirmed", "consecutiveSuspicions": 3})
        controls = {
            "control-truenetwork": {"direct": {"ok": False}, "proxy": {"ok": True}},
            "control-neftm": {"direct": {"ok": True}, "proxy": None},
            "control-selectel": {"direct": {"ok": True}, "proxy": None},
        }

        states = []
        for _ in range(3):
            result = mihui_server.classify_whitelist_monitor_results(
                settings, runtime, {"allowed-ya": {"ok": True}}, controls
            )
            runtime.update(result)
            states.append((result["state"], result["consecutiveNormals"]))

        self.assertEqual(states, [("confirmed", 1), ("confirmed", 2), ("normal", 3)])

    def test_whitelist_fallback_text_is_reversible(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        original = (
            "proxy-groups:\n"
            "  - name: PROXY\n"
            "    type: select\n"
            "rules:\n"
            "  - IP-CIDR,192.168.0.0/16,DIRECT,no-resolve\n"
            "  - DOMAIN,plex.tv,DIRECT\n"
            "  - DOMAIN-SUFFIX,ru,DIRECT\n"
            "  - MATCH,PROXY\n"
        )

        prepared = mihui_server.prepare_whitelist_fallback_text(original, settings)

        catch_all = prepared.index("MATCH,PROXY # webmihomo-whitelist: catch-all")
        self.assertLess(prepared.index("DOMAIN,plex.tv,DIRECT"), catch_all)
        self.assertLess(catch_all, prepared.index("DOMAIN-SUFFIX,ru,DIRECT"))
        self.assertTrue(mihui_server.has_whitelist_fallback_config(prepared))
        self.assertEqual(mihui_server.remove_whitelist_fallback_text(prepared), original)

    def test_whitelist_automatic_config_honors_cooldown_and_restores(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            original = "proxy-groups:\n  - name: PROXY\n    type: select\nrules:\n  - MATCH,DIRECT\n"
            config_path.write_text(original, encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            domains = self.save_whitelist_domain_snapshot(app_dir)
            settings = mihui_server.default_whitelist_monitor_settings()
            settings["actionMode"] = "automatic"
            runtime = mihui_server.default_whitelist_monitor_runtime()
            runtime.update(
                {
                    "state": "confirmed",
                    "evidenceState": "current",
                    "controlProxyRecoveries": 2,
                }
            )
            saved_texts = []

            def save_config(_app_dir, text, expected_revision=None):
                self.assertEqual(
                    expected_revision,
                    mihui_server.config_revision(config_path.read_text(encoding="utf-8")),
                )
                saved_texts.append(text)
                config_path.write_text(text, encoding="utf-8")
                return {"ok": True, "applied": True}

            health_result = {
                "ok": True,
                "group": "PROXY",
                "healthCheckTriggered": True,
                "stateRead": True,
                "now": "DIRECT",
                "direct": True,
                "message": "Проверка завершена, группа использует DIRECT",
            }
            with mock.patch.object(
                mihui_server, "save_checked_config", side_effect=save_config
            ) as save, mock.patch.object(
                mihui_server, "fetch_whitelist_domain_list_text"
            ) as fetch, mock.patch.object(
                mihui_server,
                "refresh_whitelist_proxy_group_health",
                return_value=health_result,
            ) as refresh_health:
                activated = mihui_server.reconcile_automatic_whitelist_config(
                    app_dir, settings, runtime, now=1000
                )
                runtime["state"] = "normal"
                waiting = mihui_server.reconcile_automatic_whitelist_config(
                    app_dir,
                    settings,
                    runtime,
                    now=1000 + mihui_server.WHITELIST_AUTO_ACTION_COOLDOWN_SECONDS - 1,
                )
                restored = mihui_server.reconcile_automatic_whitelist_config(
                    app_dir,
                    settings,
                    runtime,
                    now=1000 + mihui_server.WHITELIST_AUTO_ACTION_COOLDOWN_SECONDS,
                )
                final_text = config_path.read_text(encoding="utf-8")

        self.assertTrue(activated["ok"])
        self.assertTrue(activated["proxyGroupHealth"]["direct"])
        self.assertTrue(runtime["lastProxyGroupHealth"]["direct"])
        self.assertIn(
            f"DOMAIN-SUFFIX,{domains[0]},DIRECT # webmihomo-whitelist: direct {domains[0]}",
            saved_texts[0],
        )
        self.assertIsNone(waiting)
        self.assertTrue(restored["ok"])
        self.assertEqual(save.call_count, 2)
        refresh_health.assert_called_once_with(app_dir, "PROXY", 5000)
        fetch.assert_not_called()
        self.assertEqual(final_text, original)

    def test_whitelist_group_health_check_accepts_direct_fallback(self):
        requests = []

        def request(_app_dir, path, **kwargs):
            requests.append((path, kwargs))
            if path == "/proxies/PROXY":
                return {"name": "PROXY", "type": "Fallback", "now": "DIRECT"}
            return {}

        with mock.patch.object(mihui_server, "mihomo_api_request", side_effect=request):
            result = mihui_server.refresh_whitelist_proxy_group_health(
                Path("."),
                "PROXY",
                5000,
            )

        self.assertTrue(result["ok"])
        self.assertTrue(result["direct"])
        self.assertEqual(result["now"], "DIRECT")
        self.assertEqual(
            [path for path, _kwargs in requests],
            [
                "/providers/proxies/PROXY/healthcheck",
                "/proxies/PROXY",
            ],
        )

    def test_whitelist_automatic_config_does_not_fetch_during_activation(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            original = "proxy-groups:\n  - name: PROXY\n    type: select\nrules:\n  - MATCH,DIRECT\n"
            config_path.write_text(original, encoding="utf-8")
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            settings = mihui_server.default_whitelist_monitor_settings()
            settings["actionMode"] = "automatic"
            runtime = mihui_server.default_whitelist_monitor_runtime()
            runtime.update(
                {
                    "state": "confirmed",
                    "evidenceState": "current",
                    "controlProxyRecoveries": 2,
                }
            )

            with mock.patch.object(
                mihui_server, "fetch_whitelist_domain_list_text"
            ) as fetch, mock.patch.object(mihui_server, "save_checked_config") as save:
                result = mihui_server.reconcile_automatic_whitelist_config(
                    app_dir,
                    settings,
                    runtime,
                    now=1000,
                )
                final_text = config_path.read_text(encoding="utf-8")

        self.assertFalse(result["ok"])
        self.assertIn("ещё не загружен", result["message"])
        fetch.assert_not_called()
        save.assert_not_called()
        self.assertEqual(final_text, original)

    def test_whitelist_monitor_yandex_probe_wraps_only_proxy_failures(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = mihui_server.default_whitelist_monitor_settings()
            settings.update({"enabled": True, "yandexRelayEnabled": True})
            mihui_server.save_whitelist_monitor_settings(app_dir, settings)
            calls = []

            def probe_batch(_app_dir, route, endpoints, _timeout_ms):
                calls.append((route, [dict(item) for item in endpoints]))
                call_number = len(calls)
                ok = call_number in {1, 4}
                return {
                    item["id"]: {"ok": ok, "delay": 40 if ok else None, "message": ""}
                    for item in endpoints
                }

            with mock.patch.object(
                mihui_server, "run_whitelist_probe_batch", side_effect=probe_batch
            ):
                runtime = mihui_server.run_whitelist_monitor_cycle(app_dir)

        self.assertEqual(len(calls), 4)
        self.assertEqual(calls[3][0], "DIRECT")
        self.assertTrue(
            all(
                item["url"].startswith(mihui_server.WHITELIST_MONITOR_YANDEX_RELAY_URL)
                for item in calls[3][1]
            )
        )
        self.assertEqual(runtime["state"], "suspected")
        self.assertEqual(runtime["accessMode"], "yandex-only")

    def test_whitelist_monitor_does_not_confirm_unrecovered_direct_failures(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        runtime = mihui_server.default_whitelist_monitor_runtime()
        runtime["consecutiveSuspicions"] = 1
        result = mihui_server.classify_whitelist_monitor_results(
            settings,
            runtime,
            {"allowed-ya": {"ok": True}},
            {
                "control-truenetwork": {"direct": {"ok": False}, "proxy": {"ok": True}},
                "control-neftm": {"direct": {"ok": False}, "proxy": {"ok": False}},
                "control-selectel": {"direct": {"ok": True}, "proxy": None},
            },
        )

        self.assertEqual(result["state"], "unknown")
        self.assertEqual(result["consecutiveSuspicions"], 0)

    def test_whitelist_monitor_handles_missing_proxy_results_when_direct_baseline_fails(self):
        settings = mihui_server.default_whitelist_monitor_settings()
        result = mihui_server.classify_whitelist_monitor_results(
            settings,
            mihui_server.default_whitelist_monitor_runtime(),
            {"allowed-ya": {"ok": False}},
            {
                "control-truenetwork": {"direct": {"ok": False}, "proxy": None},
                "control-neftm": {"direct": {"ok": False}, "proxy": None},
                "control-selectel": {"direct": {"ok": True}, "proxy": None},
            },
        )

        self.assertEqual(result["state"], "unknown")
        self.assertEqual(result["controlProxyRecoveries"], 0)

    def test_resource_monitor_manual_switch_excludes_current_and_preserves_other_services(self):
        settings = mihui_server.default_resource_monitor_settings()
        proxies = {
            "YOUTUBE": {"type": "Selector", "now": "node-a", "all": ["node-a", "node-c", "node-b"]},
            **{name: {"type": "VLESS", "history": [{"delay": delay}]}
               for name, delay in [("node-a", 10), ("node-b", 20), ("node-c", 30)]},
        }
        for available, expected in [(True, "node-b"), (False, "node-a")]:
            with self.subTest(available=available), tempfile.TemporaryDirectory() as temp_dir:
                app_dir = Path(temp_dir)
                runtime = mihui_server.default_resource_monitor_runtime()
                other_service = dict(runtime["services"]["telegram"])
                with mock.patch.object(mihui_server, "probe_resource_node", return_value={
                    "ok": available, "delay": 20 if available else None, "message": "timeout",
                }) as probe, mock.patch.object(mihui_server, "select_proxy_group", return_value={"ok": True}) as select:
                    mihui_server.run_resource_monitor_service(
                        app_dir, settings, runtime, "youtube", proxies, force_switch=True,
                    )
                item = runtime["services"]["youtube"]
                self.assertEqual(item["currentNode"], expected)
                if available:
                    self.assertGreater(item["quarantine"]["node-a"], time.time())
                else:
                    self.assertNotIn("node-a", item["quarantine"])
                self.assertEqual(probe.call_args_list[0].args[2], "node-b")
                self.assertNotIn("node-a", [call.args[2] for call in probe.call_args_list])
                self.assertEqual(runtime["services"]["telegram"], other_service)
                if available:
                    select.assert_called_once_with(app_dir, "YOUTUBE", "node-b", expected_snapshot=proxies["YOUTUBE"])
                else:
                    select.assert_not_called()
                    self.assertEqual(item["message"], "Подходящая нода не найдена")
                mihui_server.save_resource_monitor_runtime(app_dir, runtime)
                self.assertEqual(mihui_server.load_resource_monitor_runtime(app_dir)["services"]["youtube"]["quarantine"], item["quarantine"])

    def test_resource_monitor_initial_selection_respects_quarantine_until_expiry(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["services"] = {"youtube": settings["services"]["youtube"]}
        proxies = {
            "YOUTUBE": {"type": "Selector", "now": "node-b", "all": ["node-a", "node-b"]},
            "node-a": {"type": "VLESS", "history": [{"delay": 10}]},
            "node-b": {"type": "VLESS", "history": [{"delay": 20}]},
        }
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            runtime = mihui_server.default_resource_monitor_runtime()
            runtime["services"]["youtube"]["quarantine"] = {"node-a": 2000}
            mihui_server.save_resource_monitor_runtime(app_dir, runtime)
            with mock.patch.object(mihui_server.time, "time", return_value=1000), mock.patch.object(mihui_server, "select_proxy_group") as select:
                mihui_server.select_resource_monitor_fastest_nodes(app_dir, settings, proxies)
                select.assert_not_called()
            with mock.patch.object(mihui_server.time, "time", return_value=2001), mock.patch.object(mihui_server, "select_proxy_group", return_value={"ok": True}) as select:
                mihui_server.select_resource_monitor_fastest_nodes(app_dir, settings, proxies)
                select.assert_called_once_with(app_dir, "YOUTUBE", "node-a")

    def test_resource_monitor_reserve_refresh_is_scoped_and_does_not_switch(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["maxAlternatives"] = 2
        settings["services"]["youtube"]["sources"] = []
        proxies = {
            "YOUTUBE": {"type": "Selector", "now": "active", "all": ["active", "old", "a", "b", "c"]},
            **{name: {"type": "VLESS", "history": [{"delay": delay}]}
               for name, delay in [("active", 1), ("old", 2), ("a", 3), ("b", 4), ("c", 5)]},
        }
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            runtime = mihui_server.default_resource_monitor_runtime()
            runtime["services"]["youtube"].update({
                "currentNode": "active", "quarantine": {"old": int(time.time()) + 1000},
            })
            mihui_server.save_resource_monitor_runtime(app_dir, runtime)
            with mock.patch.object(mihui_server, "load_resource_monitor_settings", return_value=settings), \
                    mock.patch.object(mihui_server, "load_resource_monitor_proxies", return_value=proxies), \
                    mock.patch.object(mihui_server, "select_proxy_group") as select, \
                    mock.patch.object(mihui_server, "probe_resource_node", side_effect=[
                        {"ok": False, "delay": None, "message": "timeout"},
                        {"ok": True, "delay": 40, "message": ""},
                    ]) as probe:
                mihui_server.refresh_resource_monitor_reserve(app_dir, group="YOUTUBE")
            select.assert_not_called()
            self.assertEqual([call.args[2] for call in probe.call_args_list], ["a", "b"])
            saved = mihui_server.load_resource_monitor_runtime(app_dir)
            item = saved["services"]["youtube"]
            self.assertEqual(item["currentNode"], "active")
            self.assertEqual(item["quarantine"], runtime["services"]["youtube"]["quarantine"])
            self.assertEqual(saved["services"]["telegram"], runtime["services"]["telegram"])
            self.assertEqual([entry["node"] for entry in item["reserve"]], ["b", "a"])
            self.assertTrue(item["reserveCheckedAt"])
            self.assertTrue(all(entry["checkedAt"] for entry in item["reserve"]))
            self.assertEqual(mihui_server.resource_monitor_candidates(
                proxies["YOUTUBE"], proxies, "active", item["quarantine"], 3, reserve=item["reserve"],
            ), ["b", "c", "a"])

    def test_resource_monitor_reserve_keeps_source_priority(self):
        group = {"all": ["a", "b"]}
        proxies = {"a": {"type": "VLESS"}, "b": {"type": "VLESS"}}
        tiers = mihui_server.resource_monitor_candidate_tiers(
            group, proxies, "", {}, 2,
            [{"name": "primary", "nodes": ["a"]}, {"name": "secondary", "nodes": ["b"]}],
            reserve=[{"node": "a", "ok": True, "delay": 100}, {"node": "b", "ok": True, "delay": 10}],
        )
        self.assertEqual([tier["candidates"] for tier in tiers], [["a"], ["b"]])

    def test_resource_monitor_manual_cycle_refreshes_only_after_success(self):
        proxies = {
            "YOUTUBE": {"type": "Selector", "now": "a", "all": ["a", "b"]},
            "a": {"type": "VLESS"}, "b": {"type": "VLESS"},
        }
        for available in (True, False):
            with self.subTest(available=available), tempfile.TemporaryDirectory() as temp_dir:
                app_dir = Path(temp_dir)
                settings = mihui_server.default_resource_monitor_settings()
                settings["enabled"] = True
                mihui_server.save_resource_monitor_settings(app_dir, settings)
                with mock.patch.object(mihui_server, "probe_resource_node", return_value={
                    "ok": available, "delay": 20 if available else None, "message": "",
                }), mock.patch.object(mihui_server, "select_proxy_group", return_value={"ok": True}), \
                        mock.patch.object(mihui_server, "start_resource_monitor_reserve_refresh") as refresh:
                    mihui_server.run_resource_monitor_cycle(app_dir, ["youtube"], proxies, force_switch=True)
                if available:
                    refresh.assert_called_once_with(app_dir, services=["youtube"])
                    self.assertEqual(mihui_server.load_resource_monitor_runtime(app_dir)["services"]["youtube"]["currentNode"], "b")
                else:
                    refresh.assert_not_called()

    def test_group_select_refreshes_reserve_only_when_changed(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            try:
                for changed in (True, False):
                    with mock.patch.object(mihui_server, "select_proxy_group", return_value={
                        "ok": True, "changed": changed, "now": "node-b",
                    }), mock.patch.object(mihui_server, "start_resource_monitor_reserve_refresh") as refresh:
                        status, _ = self.post_json(server, "/api/groups/select", {"group": "YOUTUBE", "name": "node-b"})
                        self.assertEqual(status, 200)
                        if changed:
                            refresh.assert_called_once_with(app_dir, group="YOUTUBE")
                        else:
                            refresh.assert_not_called()
            finally:
                self.stop_provider_server(server, thread)

    def test_resource_monitor_manual_switch_endpoint(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = mihui_server.default_resource_monitor_settings()
            settings["enabled"] = True
            mihui_server.save_resource_monitor_settings(app_dir, settings)
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(mihui_server, "start_resource_monitor_check", return_value={"ok": True}) as start:
                    status, _ = self.post_json(server, "/api/resource-monitor/switch", {"service": "youtube"})
                    self.assertEqual(status, 403)
                    status, _ = self.post_json(server, "/api/resource-monitor/switch", {}, headers={"X-Mihui-Action": "resource-monitor"})
                    self.assertEqual(status, 400)
                    start.assert_not_called()
                    status, _ = self.post_json(server, "/api/resource-monitor/switch", {"service": "youtube"}, headers={"X-Mihui-Action": "resource-monitor"})
                    self.assertEqual(status, 202)
                    start.assert_called_once_with(app_dir, ["youtube"], force_switch=True)
            finally:
                self.stop_provider_server(server, thread)

    def test_resource_monitor_immediately_switches_to_first_ranked_working_candidate(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["failureThreshold"] = 2
        settings["maxAlternatives"] = 3
        runtime = mihui_server.default_resource_monitor_runtime()
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b", "node-c", "DIRECT"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "history": [{"delay": 20}]},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "history": [{"delay": 30}]},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "history": [{"delay": 40}]},
        }
        probe_results = {
            "node-a": {"ok": False, "delay": None, "message": "youtube.com: timeout"},
            "node-b": {"ok": True, "delay": 90, "message": ""},
            "node-c": {"ok": True, "delay": 55, "message": ""},
        }
        order = []
        probe_timeouts = []

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            side_effect=lambda _app, _service, node, timeout, _proxies=None: (
                order.append(f"probe:{node}")
                or probe_timeouts.append(timeout)
                or probe_results[node]
            ),
        ), mock.patch.object(
            mihui_server,
            "refresh_resource_monitor_provider_delays",
            side_effect=lambda *_args, **_kwargs: order.append("refresh") or ["main"],
        ) as refresh, mock.patch.object(
            mihui_server,
            "load_resource_monitor_proxies",
            side_effect=lambda *_args: order.append("reload") or proxies,
        ), mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-b"},
        ) as select:
            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )
        item = runtime["services"]["youtube"]
        self.assertEqual(item["state"], "available")
        self.assertEqual(item["currentNode"], "node-b")
        self.assertEqual(item["delay"], 90)
        self.assertEqual(
            order,
            ["probe:node-a", "probe:node-a", "refresh", "reload", "probe:node-b"],
        )
        self.assertEqual(
            probe_timeouts,
            [
                settings["timeoutMs"],
                mihui_server.RESOURCE_MONITOR_FAILOVER_TIMEOUT_MS,
                mihui_server.RESOURCE_MONITOR_FAILOVER_TIMEOUT_MS,
            ],
        )
        self.assertGreater(item["quarantine"]["node-a"], int(time.time()))
        refresh.assert_called_once_with(
            Path(temp_dir),
            settings,
            proxies,
            services=["youtube"],
        )
        select.assert_called_once_with(Path(temp_dir), "YOUTUBE", "node-b")

    def test_resource_monitor_switches_after_two_critical_latency_checks(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["latencyThresholdMs"] = 400
        settings["maxAlternatives"] = 3
        runtime = mihui_server.default_resource_monitor_runtime()
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b", "node-c"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "delay": 60},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "delay": 20},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "delay": 30},
        }
        probe_results = {
            "node-a": {"ok": True, "delay": 600, "message": ""},
            "node-b": {"ok": True, "delay": 380, "message": ""},
            "node-c": {"ok": True, "delay": 500, "message": ""},
        }

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            side_effect=lambda _app, _service, node, _timeout, _proxies=None: probe_results[node],
        ), mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-b"},
        ) as select:
            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )
            self.assertEqual(runtime["services"]["youtube"]["state"], "warning")
            self.assertEqual(runtime["services"]["youtube"]["consecutiveSlowChecks"], 1)
            select.assert_not_called()

            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )
            switch_event = next(
                event
                for event in mihui_server.read_resource_monitor_events(Path(temp_dir))
                if event["type"] == "switch"
            )

        item = runtime["services"]["youtube"]
        self.assertEqual(item["state"], "available")
        self.assertEqual(item["currentNode"], "node-b")
        self.assertEqual(item["delay"], 380)
        self.assertEqual(item["consecutiveSlowChecks"], 0)
        self.assertIn("Высокая задержка", item["lastSwitch"]["reason"])
        self.assertIn("Высокая задержка", switch_event["reason"])
        self.assertEqual(switch_event["previousDelay"], 600)
        self.assertEqual(switch_event["threshold"], 400)
        select.assert_called_once_with(Path(temp_dir), "YOUTUBE", "node-b")

    def test_resource_monitor_proactively_switches_after_two_checks_and_100ms_gain(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["proactiveSwitchEnabled"] = True
        settings["proactiveLatencyThresholdMs"] = 250
        settings["minimumLatencyImprovementMs"] = 100
        runtime = mihui_server.default_resource_monitor_runtime()
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b", "node-c"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "delay": 295},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "delay": 30},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "delay": 40},
        }
        probe_results = {
            "node-a": {"ok": True, "delay": 295, "message": ""},
            "node-b": {"ok": True, "delay": 180, "message": ""},
            "node-c": {"ok": True, "delay": 120, "message": ""},
        }
        probe_order = []

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            side_effect=lambda _app, _service, node, _timeout, _proxies=None: (
                probe_order.append(node) or probe_results[node]
            ),
        ), mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-b"},
        ) as select:
            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )
            select.assert_not_called()

            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )

        item = runtime["services"]["youtube"]
        self.assertEqual(probe_order, ["node-a", "node-a", "node-b"])
        self.assertEqual(item["currentNode"], "node-b")
        self.assertEqual(item["delay"], 180)
        self.assertIn("Упреждающая замена", item["lastSwitch"]["reason"])
        select.assert_called_once_with(Path(temp_dir), "YOUTUBE", "node-b")

    def test_resource_monitor_keeps_node_when_proactive_gain_is_below_limit(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["proactiveSwitchEnabled"] = True
        settings["proactiveLatencyThresholdMs"] = 250
        settings["minimumLatencyImprovementMs"] = 100
        runtime = mihui_server.default_resource_monitor_runtime()
        runtime["services"]["youtube"]["consecutiveSlowChecks"] = 1
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b", "node-c"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "delay": 295},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "delay": 30},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "delay": 40},
        }
        probe_results = {
            "node-a": {"ok": True, "delay": 295, "message": ""},
            "node-b": {"ok": True, "delay": 210, "message": ""},
            "node-c": {"ok": True, "delay": 120, "message": ""},
        }
        probe_order = []

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            side_effect=lambda _app, _service, node, _timeout, _proxies=None: (
                probe_order.append(node) or probe_results[node]
            ),
        ), mock.patch.object(mihui_server, "select_proxy_group") as select:
            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )

        item = runtime["services"]["youtube"]
        self.assertEqual(probe_order, ["node-a", "node-b"])
        self.assertEqual(item["currentNode"], "node-a")
        self.assertEqual(item["consecutiveSlowChecks"], 0)
        self.assertEqual(item["message"], "Более быстрая нода не найдена")
        select.assert_not_called()

    def test_resource_monitor_accepts_provider_nodes_omitted_from_proxies_map(self):
        settings = mihui_server.default_resource_monitor_settings()
        proxies = {
            name: {
                "name": name,
                "type": "Selector",
                "now": "provider-node",
                "all": ["provider-node", "provider-node-2"],
            }
            for name in ("YOUTUBE", "TIKTOK", "TELEGRAM", "WHATSAPP", "INSTAGRAM", "TWITTER", "AI")
        }

        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            return_value={"proxies": proxies},
        ):
            readiness = mihui_server.get_resource_monitor_readiness(Path("."), settings)

        self.assertTrue(readiness["ready"])
        self.assertTrue(all(item["ready"] for item in readiness["services"].values()))
        self.assertEqual(
            mihui_server.resource_monitor_candidates(
                proxies["YOUTUBE"],
                proxies,
                "provider-node",
                {},
                3,
            ),
            ["provider-node-2"],
        )

    def test_resource_monitor_uses_mihomo_provider_delays_for_initial_selection(self):
        settings = mihui_server.default_resource_monitor_settings()
        for service in settings["services"].values():
            service["enabled"] = False
        settings["services"]["youtube"]["enabled"] = True
        group = {
            "name": "YOUTUBE",
            "type": "Selector",
            "now": "node-a",
            "all": ["node-a", "node-b", "node-c"],
        }

        def request(_app_dir, path, **_kwargs):
            if path == "/proxies":
                return {
                    "proxies": {
                        "YOUTUBE": group,
                        "node-a": {
                            "name": "node-a",
                            "type": "VLESS",
                            "alive": True,
                            "history": [{"delay": 10}],
                        },
                        "node-b": {
                            "name": "node-b",
                            "type": "VLESS",
                            "alive": True,
                            "history": [{"delay": 900}],
                        },
                        "node-c": {"name": "node-c", "type": "VLESS", "alive": True},
                    }
                }
            if path == "/providers/proxies":
                return {
                    "providers": {
                        "main": {
                            "proxies": [
                                {"name": "node-a", "type": "VLESS", "alive": True, "history": [{"delay": 80}]},
                                {"name": "node-b", "type": "VLESS", "alive": True, "history": [{"delay": 25}]},
                                {"name": "node-c", "type": "VLESS", "alive": True, "history": [{"delay": 45}]},
                            ]
                        }
                    }
                }
            raise AssertionError(path)

        with mock.patch.object(mihui_server, "mihomo_api_request", side_effect=request), mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-b"},
        ) as select:
            proxies = mihui_server.load_resource_monitor_proxies(Path("."))
            result = mihui_server.select_resource_monitor_fastest_nodes(Path("."), settings, proxies)

        self.assertTrue(result["ok"])
        self.assertEqual(
            mihui_server.resource_monitor_candidates(group, proxies, "", {}, 3),
            ["node-b", "node-c", "node-a"],
        )
        self.assertEqual(proxies["node-b"]["_mihui_provider"], "main")
        self.assertEqual(mihui_server.get_proxy_delay(proxies["node-b"]), 25)
        select.assert_called_once_with(Path("."), "YOUTUBE", "node-b")

    def test_resource_monitor_limits_candidates_to_selected_source_groups(self):
        settings = mihui_server.default_resource_monitor_settings()
        for service in settings["services"].values():
            service["enabled"] = False
        settings["services"]["youtube"].update(
            {
                "enabled": True,
                "sources": ["PROXY"],
            }
        )
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-c",
                "all": ["node-a", "node-b", "node-c"],
            },
            "FASTEST": {"name": "FASTEST", "type": "URLTest", "all": ["node-a"]},
            "WHITE-RU": {"name": "WHITE-RU", "type": "Selector", "all": ["node-b"]},
            "PROXY": {
                "name": "PROXY",
                "type": "Fallback",
                "all": ["FASTEST", "WHITE-RU"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "delay": 35},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "delay": 25},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "delay": 5},
        }

        with mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-b"},
        ) as select:
            result = mihui_server.select_resource_monitor_fastest_nodes(Path("."), settings, proxies)

        self.assertTrue(result["ok"])
        self.assertEqual(
            mihui_server.resource_monitor_source_nodes(settings["services"]["youtube"], proxies),
            {"node-a", "node-b"},
        )
        self.assertEqual(
            [
                (tier["name"], tier["nodes"])
                for tier in mihui_server.resource_monitor_source_tiers(
                    settings["services"]["youtube"],
                    proxies,
                )
            ],
            [("FASTEST", {"node-a"}), ("WHITE-RU", {"node-b"})],
        )
        select.assert_called_once_with(Path("."), "YOUTUBE", "node-a")

    def test_resource_monitor_exhausts_first_source_tier_before_next(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["failureThreshold"] = 1
        settings["services"]["youtube"]["sources"] = ["PROXY"]
        runtime = mihui_server.default_resource_monitor_runtime()
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b", "node-c"],
            },
            "PROXY": {
                "name": "PROXY",
                "type": "Fallback",
                "all": ["FASTEST", "WHITE-RU"],
            },
            "FASTEST": {
                "name": "FASTEST",
                "type": "URLTest",
                "all": ["node-a", "node-b"],
            },
            "WHITE-RU": {
                "name": "WHITE-RU",
                "type": "Selector",
                "all": ["node-c"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "delay": 20},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "delay": 30},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "delay": 10},
        }
        probe_results = {
            "node-a": {"ok": False, "delay": None, "message": "timeout"},
            "node-b": {"ok": True, "delay": 60, "message": ""},
            "node-c": {"ok": True, "delay": 25, "message": ""},
        }
        probe_order = []

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            side_effect=lambda _app, _service, node, _timeout, _proxies=None: (
                probe_order.append(node) or probe_results[node]
            ),
        ), mock.patch.object(
            mihui_server,
            "refresh_resource_monitor_provider_delays",
            return_value=[],
        ), mock.patch.object(
            mihui_server,
            "load_resource_monitor_proxies",
            return_value=proxies,
        ), mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-b"},
        ) as select:
            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )

        self.assertEqual(probe_order, ["node-a", "node-b"])
        self.assertEqual(runtime["services"]["youtube"]["currentNode"], "node-b")
        select.assert_called_once_with(Path(temp_dir), "YOUTUBE", "node-b")

    def test_resource_monitor_returns_to_first_working_source_tier(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["services"]["youtube"]["sources"] = ["PROXY"]
        runtime = mihui_server.default_resource_monitor_runtime()
        runtime["services"]["youtube"].update(
            {
                "state": "warning",
                "consecutiveFailures": 1,
                "message": "timeout",
            }
        )
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-c",
                "all": ["node-a", "node-b", "node-c"],
            },
            "PROXY": {
                "name": "PROXY",
                "type": "Fallback",
                "all": ["FASTEST", "WHITE-RU"],
            },
            "FASTEST": {
                "name": "FASTEST",
                "type": "URLTest",
                "all": ["node-a", "node-b"],
            },
            "WHITE-RU": {
                "name": "WHITE-RU",
                "type": "Selector",
                "all": ["node-c"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True, "delay": 30},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True, "delay": 40},
            "node-c": {"name": "node-c", "type": "VLESS", "alive": True, "delay": 20},
        }
        probe_results = {
            "node-a": {"ok": True, "delay": 55, "message": ""},
            "node-b": {"ok": True, "delay": 65, "message": ""},
            "node-c": {"ok": True, "delay": 45, "message": ""},
        }
        probe_order = []

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "probe_resource_node",
            side_effect=lambda _app, _service, node, _timeout, _proxies=None: (
                probe_order.append(node) or probe_results[node]
            ),
        ), mock.patch.object(
            mihui_server,
            "select_proxy_group",
            return_value={"ok": True, "changed": True, "group": "YOUTUBE", "now": "node-a"},
        ) as select:
            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )
            select.assert_not_called()
            self.assertEqual(runtime["services"]["youtube"]["priorityRecoveryChecks"], 1)
            recovery_events = [
                event
                for event in mihui_server.read_resource_monitor_events(Path(temp_dir))
                if event["type"] == "recovered"
            ]
            self.assertEqual(len(recovery_events), 1)
            self.assertEqual(recovery_events[0]["node"], "node-c")

            mihui_server.run_resource_monitor_service(
                Path(temp_dir),
                settings,
                runtime,
                "youtube",
                proxies,
            )

        item = runtime["services"]["youtube"]
        self.assertEqual(probe_order, ["node-c", "node-a", "node-c", "node-a"])
        self.assertEqual(item["currentNode"], "node-a")
        self.assertEqual(item["priorityRecoveryChecks"], 0)
        self.assertNotIn("node-c", item["quarantine"])
        self.assertIn("FASTEST", item["lastSwitch"]["reason"])
        select.assert_called_once_with(Path(temp_dir), "YOUTUBE", "node-a")

    def test_resource_monitor_keeps_current_node_without_mihomo_delay(self):
        settings = mihui_server.default_resource_monitor_settings()
        for service in settings["services"].values():
            service["enabled"] = False
        settings["services"]["youtube"]["enabled"] = True
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b"],
            },
            "node-a": {"name": "node-a", "type": "VLESS", "alive": True},
            "node-b": {"name": "node-b", "type": "VLESS", "alive": True},
        }

        with mock.patch.object(mihui_server, "select_proxy_group") as select:
            result = mihui_server.select_resource_monitor_fastest_nodes(Path("."), settings, proxies)

        self.assertTrue(result["ok"])
        self.assertEqual(result["services"]["youtube"]["now"], "node-a")
        select.assert_not_called()

    def test_resource_monitor_enabled_settings_apply_fastest_mihomo_nodes(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["enabled"] = True
        proxies = {"YOUTUBE": {"type": "Selector", "now": "node-a", "all": ["node-a"]}}

        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            mihui_server.save_resource_monitor_settings(app_dir, settings)
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server,
                    "get_resource_monitor_readiness",
                    return_value={"ready": True, "message": "", "services": {}},
                ), mock.patch.object(
                    mihui_server,
                    "load_resource_monitor_proxies",
                    return_value=proxies,
                ), mock.patch.object(
                    mihui_server,
                    "select_resource_monitor_fastest_nodes",
                    return_value={"ok": True, "services": {}},
                ) as select_fastest, mock.patch.object(
                    mihui_server,
                    "get_resource_monitor_status",
                    return_value={"ok": True, "config": settings},
                ):
                    status, result = self.post_json(
                        server,
                        "/api/resource-monitor/settings",
                        settings,
                        headers={"X-Mihui-Action": "resource-monitor"},
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertTrue(result["ok"])
        select_fastest.assert_called_once_with(app_dir, mihui_server.validate_resource_monitor_settings(settings), proxies)

    def test_resource_monitor_startup_refreshes_ranking_before_selection(self):
        settings = mihui_server.default_resource_monitor_settings()
        settings["enabled"] = True
        stale = {"YOUTUBE": {"type": "Selector", "now": "node-a", "all": ["node-a", "node-b"]}}
        fresh = {
            **stale,
            "node-a": {"name": "node-a", "type": "VLESS", "delay": 80},
            "node-b": {"name": "node-b", "type": "VLESS", "delay": 25},
        }
        providers = {
            "main": {
                "proxies": [
                    {"name": "node-a", "type": "VLESS"},
                    {"name": "node-b", "type": "VLESS"},
                ]
            }
        }
        order = []

        with tempfile.TemporaryDirectory() as temp_dir, mock.patch.object(
            mihui_server,
            "load_resource_monitor_settings",
            return_value=settings,
        ), mock.patch.object(
            mihui_server,
            "load_resource_monitor_proxy_snapshot",
            return_value=(stale, providers),
        ), mock.patch.object(
            mihui_server,
            "load_resource_monitor_proxies",
            return_value=fresh,
        ), mock.patch.object(
            mihui_server,
            "refresh_resource_monitor_provider_delays",
            side_effect=lambda *_args, **_kwargs: order.append("refresh") or ["main"],
        ) as refresh, mock.patch.object(
            mihui_server,
            "select_resource_monitor_fastest_nodes",
            side_effect=lambda *_args: order.append("select") or {"ok": True, "services": {}},
        ) as select, mock.patch.object(
            mihui_server,
            "run_resource_monitor_cycle",
            side_effect=lambda *_args, **_kwargs: order.append("cycle") or {},
        ) as cycle:
            app_dir = Path(temp_dir)
            mihui_server.run_resource_monitor_startup_cycle(app_dir)

        self.assertEqual(order, ["refresh", "select", "cycle"])
        refresh.assert_called_once_with(app_dir, settings, stale, providers=providers)
        select.assert_called_once_with(app_dir, settings, fresh)
        cycle.assert_called_once_with(app_dir, proxies=fresh)

    def test_resource_monitor_refreshes_only_used_proxy_providers(self):
        settings = mihui_server.default_resource_monitor_settings()
        for service in settings["services"].values():
            service["enabled"] = False
        settings["services"]["youtube"]["enabled"] = True
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b"],
            }
        }
        provider_data = {
            "providers": {
                "main": {
                    "proxies": [
                        {"name": "node-a", "type": "VLESS"},
                        {"name": "node-b", "type": "VLESS"},
                    ]
                },
                "unused": {"proxies": [{"name": "node-z", "type": "VLESS"}]},
            }
        }
        requests = []

        def request(_app_dir, path, **_kwargs):
            requests.append(path)
            if path == "/providers/proxies":
                return provider_data
            return {}

        with mock.patch.object(mihui_server, "mihomo_api_request", side_effect=request):
            checked = mihui_server.refresh_resource_monitor_provider_delays(
                Path("."),
                settings,
                proxies,
            )

        self.assertEqual(checked, ["main"])
        self.assertEqual(
            requests,
            ["/providers/proxies", "/providers/proxies/main/healthcheck"],
        )

    def test_resource_monitor_reuses_loaded_provider_snapshot_for_refresh(self):
        settings = mihui_server.default_resource_monitor_settings()
        for service in settings["services"].values():
            service["enabled"] = False
        settings["services"]["youtube"]["enabled"] = True
        proxies = {
            "YOUTUBE": {
                "name": "YOUTUBE",
                "type": "Selector",
                "now": "node-a",
                "all": ["node-a", "node-b"],
            }
        }
        providers = {
            "main": {
                "proxies": [
                    {"name": "node-a", "type": "VLESS"},
                    {"name": "node-b", "type": "VLESS"},
                ]
            },
            "unused": {"proxies": [{"name": "node-z", "type": "VLESS"}]},
        }
        requests = []

        def request(_app_dir, path, **_kwargs):
            requests.append(path)
            return {}

        with mock.patch.object(mihui_server, "mihomo_api_request", side_effect=request):
            checked = mihui_server.refresh_resource_monitor_provider_delays(
                Path("."),
                settings,
                proxies,
                providers=providers,
            )

        self.assertEqual(checked, ["main"])
        self.assertEqual(requests, ["/providers/proxies/main/healthcheck"])

    def test_resource_monitor_delay_uses_mihomo_proxy_probe(self):
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            return_value={"delay": 47},
        ) as request:
            delay = mihui_server.resource_monitor_delay(
                Path("."),
                "node name",
                {"url": "https://example.com/generate_204", "expected": 204},
                5000,
            )

        self.assertEqual(delay, 47)
        path = request.call_args.args[1]
        self.assertTrue(path.startswith("/proxies/node%20name/delay?"))
        query = urllib.parse.parse_qs(urllib.parse.urlsplit(path).query)
        self.assertEqual(query["url"], ["https://example.com/generate_204"])
        self.assertEqual(query["timeout"], ["5000"])
        self.assertEqual(query["expected"], ["204"])

    def test_resource_monitor_delay_uses_provider_healthcheck_for_provider_node(self):
        with mock.patch.object(
            mihui_server,
            "mihomo_api_request",
            return_value={"delay": 53},
        ) as request:
            delay = mihui_server.resource_monitor_delay(
                Path("."),
                "node name",
                {"url": "https://example.com/generate_204", "expected": 204},
                5000,
                {"_mihui_provider": "main provider"},
            )

        self.assertEqual(delay, 53)
        path = request.call_args.args[1]
        self.assertTrue(
            path.startswith(
                "/providers/proxies/main%20provider/node%20name/healthcheck?"
            )
        )
        query = urllib.parse.parse_qs(urllib.parse.urlsplit(path).query)
        self.assertEqual(query["url"], ["https://example.com/generate_204"])
        self.assertEqual(query["timeout"], ["5000"])
        self.assertNotIn("expected", query)

    def test_resource_monitor_settings_endpoint_requires_action_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            try:
                status, result = self.post_json(
                    server,
                    "/api/resource-monitor/settings",
                    mihui_server.default_resource_monitor_settings(),
                )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 403)
        self.assertFalse(result["ok"])

    def test_dns_lab_endpoints_save_settings_and_require_action_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            settings = {"enabled": True, "intervalSeconds": 120, "timeoutMs": 5000}
            try:
                forbidden_status, forbidden = self.post_json(
                    server, "/api/dns-lab/settings", settings
                )
                status, result = self.post_json(
                    server,
                    "/api/dns-lab/settings",
                    settings,
                    headers={"X-Mihui-Action": "dns-lab"},
                )
                get_status, loaded = self.get_json(server, "/api/dns-lab")
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(forbidden_status, 403)
        self.assertFalse(forbidden["ok"])
        self.assertEqual(status, 200)
        self.assertEqual(result["config"], {**settings, "localObservation": False, "localNames": []})
        self.assertEqual(get_status, 200)
        self.assertEqual(loaded["config"], {**settings, "localObservation": False, "localNames": []})

    def test_dns_observation_api_only_saves_settings_without_network_or_activation(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            settings = {**mihui_server.default_dns_lab_settings(), "enabled": True,
                        "localObservation": True, "localNames": [{"name": "nas.lan", "expectedAddresses": []}]}
            try:
                with mock.patch.object(mihui_server, "apply_dns_protection_action", side_effect=AssertionError), mock.patch.object(
                    mihui_server, "collect_local_dns_observation", side_effect=AssertionError
                ), mock.patch.object(mihui_server, "mihomo_api_request", side_effect=AssertionError):
                    forbidden, _ = self.post_json(server, "/api/dns/observation/settings", settings)
                    unconfigured, _ = self.post_json(server, "/api/dns/observation/check", {},
                                                     headers={"X-Mihui-Action": "dns-observation"})
                    status, saved = self.post_json(server, "/api/dns/observation/settings", settings,
                                                  headers={"X-Mihui-Action": "dns-observation"})
                    read_status, loaded = self.get_json(server, "/api/dns/observation?limit=576")
            finally:
                self.stop_provider_server(server, thread)
        self.assertEqual(forbidden, 403)
        self.assertEqual(unconfigured, 400)
        self.assertEqual(status, 200)
        self.assertEqual(read_status, 200)
        self.assertEqual(saved["config"], settings)
        self.assertEqual(loaded["config"], settings)

    def test_whitelist_monitor_endpoint_saves_settings_without_checking_mihomo(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            settings = mihui_server.default_whitelist_monitor_settings()
            settings["intervalSeconds"] = 120
            try:
                with mock.patch.object(mihui_server, "mihomo_api_request") as request:
                    status, result = self.post_json(
                        server,
                        "/api/whitelist-monitor/settings",
                        settings,
                        headers={"X-Mihui-Action": "whitelist-monitor"},
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertTrue(result["ok"])
        self.assertEqual(result["config"]["intervalSeconds"], 120)
        request.assert_not_called()

    def test_whitelist_domain_list_endpoint_returns_only_local_snapshot(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            domains = self.save_whitelist_domain_snapshot(app_dir, updated_at=1000)
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server, "fetch_whitelist_domain_list_text"
                ) as fetch:
                    status, result = self.get_json(
                        server,
                        "/api/whitelist-monitor/domain-list",
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertTrue(result["ready"])
        self.assertEqual(result["domains"], domains)
        fetch.assert_not_called()

    def test_whitelist_monitor_disable_restores_automatic_config_first(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            config_path = app_dir / "config.yaml"
            original = "proxy-groups:\n  - name: PROXY\n    type: select\nrules:\n  - MATCH,DIRECT\n"
            settings = mihui_server.default_whitelist_monitor_settings()
            settings.update({"enabled": True, "actionMode": "automatic"})
            config_path.write_text(
                mihui_server.prepare_whitelist_fallback_text(original, settings),
                encoding="utf-8",
            )
            (app_dir / "mihui.env").write_text(
                f'MIHUI_CONFIG_PATH="{config_path}"\n', encoding="utf-8"
            )
            mihui_server.save_whitelist_monitor_settings(app_dir, settings)
            disabled = dict(settings)
            disabled["enabled"] = False

            def save_config(_app_dir, text, expected_revision=None):
                self.assertEqual(
                    expected_revision,
                    mihui_server.config_revision(config_path.read_text(encoding="utf-8")),
                )
                config_path.write_text(text, encoding="utf-8")
                return {"ok": True, "applied": True}

            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server, "save_checked_config", side_effect=save_config
                ) as save:
                    status, result = self.post_json(
                        server,
                        "/api/whitelist-monitor/settings",
                        disabled,
                        headers={"X-Mihui-Action": "whitelist-monitor"},
                    )
            finally:
                self.stop_provider_server(server, thread)

            final_text = config_path.read_text(encoding="utf-8")

        self.assertEqual(status, 200)
        self.assertFalse(result["config"]["enabled"])
        self.assertEqual(save.call_count, 1)
        self.assertEqual(final_text, original)

    def test_whitelist_monitor_proxy_check_uses_saved_group_and_endpoint(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            settings = mihui_server.default_whitelist_monitor_settings()
            settings["enabled"] = True
            settings["proxyGroup"] = "MY PROXY"
            mihui_server.save_whitelist_monitor_settings(app_dir, settings)
            endpoint = settings["controlEndpoints"][0]
            server, thread = self.start_mihui_server(app_dir)
            try:
                with mock.patch.object(
                    mihui_server,
                    "mihomo_api_request",
                    return_value={"delay": 63},
                ) as request:
                    status, result = self.post_json(
                        server,
                        "/api/whitelist-monitor/proxy-check",
                        {"endpointId": endpoint["id"]},
                        headers={"X-Mihui-Action": "whitelist-monitor"},
                    )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 200)
        self.assertTrue(result["ok"])
        self.assertEqual(result["proxyGroup"], "MY PROXY")
        self.assertEqual(result["result"], {"ok": True, "delay": 63, "message": ""})
        path = request.call_args.args[1]
        self.assertTrue(path.startswith("/proxies/MY%20PROXY/delay?"))
        query = urllib.parse.parse_qs(urllib.parse.urlsplit(path).query)
        self.assertEqual(query["url"], [endpoint["url"]])

    def test_whitelist_monitor_proxy_check_requires_action_header(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            app_dir = Path(temp_dir)
            server, thread = self.start_mihui_server(app_dir)
            try:
                status, result = self.post_json(
                    server,
                    "/api/whitelist-monitor/proxy-check",
                    {"endpointId": "control-mirror-truenetwork"},
                )
            finally:
                self.stop_provider_server(server, thread)

        self.assertEqual(status, 403)
        self.assertFalse(result["ok"])


if __name__ == "__main__":
    unittest.main()
