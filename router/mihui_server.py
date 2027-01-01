#!/usr/bin/env python3
import argparse
import base64
import binascii
import codecs
import errno
import filecmp
import gzip
import hashlib
import hmac
import html
import http.client
import io
import ipaddress
import json
import os
import platform
import re
import select
import shutil
import shlex
import signal
import socket
import ssl
import stat
import struct
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager, ExitStack
from datetime import datetime
from email.utils import parsedate_to_datetime
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

try:
    import pty
except ImportError:  # pragma: no cover - PTY is available on the target router
    pty = None


MIHUI_INSTANCE_ID = uuid.uuid4().hex
DEFAULT_CONFIG_PATH = "/opt/etc/mihomo/config.yaml"
DEFAULT_MIHUI_INIT_SCRIPT = "/opt/etc/init.d/S99mihui"
MIHUI_INIT_OWNER_MARKER = 'MIHUI_INIT_OWNER="KiMorev/MihUI"'
MIHUI_SERVICE_FIX_MARKERS = (
    'pid_file_matches() {',
    'pid_file_matches "$PID_FILE" "$SERVICE_SCRIPT supervise"',
    'pid_file_matches "$CHILD_PID_FILE" "$SERVER_PY"',
    'process_pids() {',
)
DEFAULT_GITHUB_REPO = "KiMorev/MihUI"
DEFAULT_XKEEN_GITHUB_REPO = "jameszeroX/XKeen"
DEFAULT_MIHOMO_GITHUB_REPO = "MetaCubeX/mihomo"
PRIZRAK_GITHUB_REPO = "legiz-ru/Prizrak-Core"
DEFAULT_XKEEN_DIR = "/opt/etc/xkeen"
XKEEN_UI_INIT_SCRIPTS = (
    "/opt/etc/init.d/S99xkeen-ui-umarcheh001",
    "/opt/etc/init.d/S99xkeen-ui",
)
XKEEN_STATUS_TIMEOUT = 8
XKEEN_FILES_MAX_BYTES = 512 * 1024
XKEEN_BETA_ARCHIVE_MAX_BYTES = 2 * 1024 * 1024
XKEEN_COMMAND_TIMEOUT = 30 * 60
XKEEN_COMMAND_MAX_OUTPUT_CHARS = 1024 * 1024
COMPONENT_RELEASE_CACHE_TTL = 6 * 60 * 60
GITHUB_CHECK_MIN_INTERVAL = 60
COMPONENT_DNS_FALLBACK_ARGS = ("-4", "--doh-url", "https://1.1.1.1/dns-query")
COMPONENT_ACTION_TIMEOUT = 10 * 60
OPKG_BINARY = Path("/opt/bin/opkg")
OPKG_CONFIG = Path("/opt/etc/opkg.conf")
OPKG_STATUS = Path("/opt/lib/opkg/status")
OPKG_MAX_BYTES = 4 * 1024 * 1024
OPKG_FEEDS = {
    "aarch64-k3.10": ("aarch64", 2, 1, 183),
    "armv7sf-k3.2": ("armv7", 1, 1, 40),
    "armv7sf-k2.6": ("armv7", 1, 1, 40),
    "armv5sf-k3.2": ("armv5", 1, 1, 40),
    "mipselsf-k3.4": ("mips", 1, 1, 8),
    "mipssf-k3.4": ("mips", 1, 2, 8),
    "x64-k3.2": ("x86_64", 2, 1, 62),
}
MIHUI_UPDATE_TIMEOUT = 5 * 60
PROVIDER_ADAPTER_PATH = "/mihomo/provider.yaml"
PROVIDER_ADAPTER_HWID_PATH = "/mihomo/hwid/provider.yaml"
PROVIDER_ADAPTER_MAX_BYTES = 20 * 1024 * 1024
XRAY_PROVIDER_ADAPTER_PATH = "/mihomo/xray/provider.yaml"
XRAY_PROVIDER_ADAPTER_MAX_BYTES = 512 * 1024
XRAY_PROVIDER_ADAPTER_STATUS_LIMIT = 64
PROVIDER_ADAPTER_BLOCKED_HEADERS = {
    "host",
    "connection",
    "content-length",
    "transfer-encoding",
    "accept-encoding",
}
DEFAULT_HAPP_FALLBACK_USER_AGENT = "Happ/1.0"
HAPP_AES_GCM_IV = b"kkkkkkkkkkkk"
HAPP_AES_GCM_KEYS = {
    "key01": b"key01:3jk#R2d&Dd",
    "key02": b'key02:+]%4ij#P"/',
    "key03": b'key03:?&YNg/"L3}',
    "key04": b'key04:+-4b"-?S${',
    "key05": b"key05:N5<a/(~jJ'",
    "key06": b'key06:s5\\["=`uC/',
    "key07": b"key07:(H+b'')_@5",
    "key08": b"key08:W'=)[/~i9w",
    "key09": b"key09:'2%`C~>)_d",
    "key10": b"key10:)\\'h]*#7MP",
}
XKEEN_COMMAND_GROUPS = [
    {
        "title": "Установка",
        "tone": "warning",
        "items": [
            {"flag": "-i", "description": "Установить XKeen, ядра и геобазы"},
            {"flag": "-io", "description": "Запустить офлайн-установку XKeen"},
            {"flag": "-toff", "description": "Отключить таймаут загрузки с GitHub"},
        ],
    },
    {
        "title": "Обновление",
        "tone": "warning",
        "items": [
            {"flag": "-uk", "description": "Обновить XKeen"},
            {"flag": "-ug", "description": "Обновить GeoFile и GeoIPSET"},
            {"flag": "-ux", "description": "Выбрать версию Xray"},
            {"flag": "-um", "description": "Выбрать версию Mihomo"},
            {"flag": "-ugc", "description": "Создать задачу автообновления геобаз"},
        ],
    },
    {
        "title": "Регистрация в системе",
        "tone": "warning",
        "items": [
            {"flag": "-rrx", "description": "Зарегистрировать Xray"},
            {"flag": "-rrm", "description": "Зарегистрировать Mihomo"},
            {"flag": "-ri", "description": "Добавить XKeen в автозапуск init.d"},
        ],
    },
    {
        "title": "Удаление",
        "tone": "danger",
        "items": [
            {"flag": "-remove", "description": "Полностью удалить XKeen"},
            {"flag": "-dgs", "description": "Удалить GeoSite"},
            {"flag": "-dgi", "description": "Удалить GeoIP"},
            {"flag": "-dgips", "description": "Удалить GeoIPSET"},
            {"flag": "-dx", "description": "Удалить Xray"},
            {"flag": "-dm", "description": "Удалить Mihomo"},
            {"flag": "-dk", "description": "Удалить XKeen"},
            {"flag": "-dgc", "description": "Удалить задачу автообновления геобаз"},
            {"flag": "-drk", "description": "Удалить регистрацию XKeen"},
            {"flag": "-drx", "description": "Удалить регистрацию Xray"},
            {"flag": "-drm", "description": "Удалить регистрацию Mihomo"},
        ],
    },
    {
        "title": "Порты прокси",
        "tone": "success",
        "items": [
            {"flag": "-ap", "description": "Добавить проксируемый порт"},
            {"flag": "-dp", "description": "Удалить проксируемый порт"},
            {"flag": "-cp", "description": "Показать проксируемые порты"},
            {"flag": "-ape", "description": "Добавить порт-исключение"},
            {"flag": "-dpe", "description": "Удалить порт-исключение"},
            {"flag": "-cpe", "description": "Показать порты-исключения"},
        ],
    },
    {
        "title": "Переустановка",
        "tone": "success",
        "items": [
            {"flag": "-k", "description": "Переустановить XKeen"},
            {"flag": "-g", "description": "Переустановить GeoFile"},
            {"flag": "-gips", "description": "Переустановить GeoIPSET"},
        ],
    },
    {
        "title": "Резервные копии",
        "tone": "success",
        "items": [
            {"flag": "-kb", "description": "Создать копию XKeen"},
            {"flag": "-kbr", "description": "Восстановить XKeen"},
            {"flag": "-xb", "description": "Создать копию конфигурации Xray"},
            {"flag": "-xbr", "description": "Восстановить конфигурацию Xray"},
            {"flag": "-mb", "description": "Создать копию конфигурации Mihomo"},
            {"flag": "-mbr", "description": "Восстановить конфигурацию Mihomo"},
        ],
    },
    {
        "title": "Управление прокси",
        "tone": "info",
        "items": [
            {"flag": "-start", "description": "Запустить прокси-клиент"},
            {"flag": "-stop", "description": "Остановить прокси-клиент"},
            {"flag": "-restart", "description": "Перезапустить прокси-клиент"},
            {"flag": "-status", "description": "Показать состояние прокси-клиента"},
            {"flag": "-tp", "description": "Показать порты, шлюз и протокол"},
            {"flag": "-auto", "description": "Переключить автозапуск прокси"},
            {"flag": "-d", "description": "Настроить задержку автозапуска"},
            {"flag": "-fd", "description": "Переключить контроль файловых дескрипторов"},
            {"flag": "-diag", "description": "Запустить диагностику"},
            {"flag": "-channel", "description": "Переключить канал обновлений XKeen"},
            {"flag": "-xray", "description": "Переключиться на Xray"},
            {"flag": "-mihomo", "description": "Переключиться на Mihomo"},
            {"flag": "-ipv6", "description": "Переключить IPv6 в KeeneticOS"},
            {"flag": "-dns", "description": "Переключить перенаправление DNS"},
            {"flag": "-pr", "description": "Переключить проксирование Entware"},
            {"flag": "-extmsg", "description": "Переключить расширенные сообщения"},
            {"flag": "-cbk", "description": "Переключить резервную копию при обновлении"},
            {"flag": "-aghfix", "description": "Настроить IP клиентов в журнале AdGuard Home"},
        ],
    },
    {
        "title": "Модули и информация",
        "tone": "info",
        "items": [
            {"flag": "-modules", "description": "Перенести модули в пользовательский каталог"},
            {"flag": "-delmodules", "description": "Удалить пользовательские модули"},
            {"flag": "-about", "description": "Показать сведения о программе"},
            {"flag": "-ad", "description": "Открыть информацию о поддержке проекта"},
            {"flag": "-af", "description": "Открыть способы обратной связи"},
            {"flag": "-v", "description": "Показать версию XKeen"},
        ],
    },
]
XKEEN_COMMAND_FLAGS = {
    item["flag"]
    for group in XKEEN_COMMAND_GROUPS
    for item in group["items"]
}
RESOURCE_MONITOR_LOG_MAX_BYTES = 512 * 1024
RESOURCE_MONITOR_HISTORY_SECONDS = 24 * 60 * 60
RESOURCE_MONITOR_LOG_RETENTION_SECONDS = 25 * 60 * 60
RESOURCE_MONITOR_LOG_PRUNE_INTERVAL_SECONDS = 60 * 60
RESOURCE_MONITOR_SLOW_CHECK_THRESHOLD = 2
RESOURCE_MONITOR_PRIORITY_RECOVERY_THRESHOLD = 2
RESOURCE_MONITOR_MIN_LATENCY_IMPROVEMENT_RATIO = 0.25
RESOURCE_MONITOR_STARTUP_WARMUP_SECONDS = 15
RESOURCE_MONITOR_FAILOVER_TIMEOUT_MS = 3000
RESOURCE_MONITOR_GROUP_TYPES = {
    "selector",
    "select",
    "urltest",
    "url-test",
    "fallback",
    "loadbalance",
    "load-balance",
    "relay",
    "smart",
}
RESOURCE_MONITOR_BUILTINS = {
    "DIRECT",
    "REJECT",
    "REJECT-DROP",
    "PASS",
    "COMPATIBLE",
    "GLOBAL",
}
RESOURCE_MONITOR_SERVICES = {
    "youtube": {
        "title": "YouTube",
        "group": "YOUTUBE",
        "endpoints": [{"url": "https://www.youtube.com/generate_204", "expected": 204}],
    },
    "tiktok": {
        "title": "TikTok",
        "group": "TIKTOK",
        "endpoints": [{"url": "https://www.tiktok.com/robots.txt", "expected": 200}],
    },
    "telegram": {
        "title": "Telegram",
        "group": "TELEGRAM",
        "endpoints": [{"url": "https://telegram.org/", "expected": 200}],
    },
    "whatsapp": {
        "title": "WhatsApp",
        "group": "WHATSAPP",
        "endpoints": [{"url": "https://www.whatsapp.com/", "expected": 200}],
    },
    "instagram": {
        "title": "Instagram",
        "group": "INSTAGRAM",
        "endpoints": [{"url": "https://www.instagram.com/robots.txt", "expected": 200}],
    },
    "twitter": {
        "title": "X (Twitter)",
        "group": "TWITTER",
        "endpoints": [{"url": "https://x.com/robots.txt", "expected": 200}],
    },
    "ai": {
        "title": "AI",
        "group": "AI",
        "endpoints": [
            {"url": "https://chatgpt.com/cdn-cgi/trace", "expected": 200},
            {"url": "https://claude.ai/cdn-cgi/trace", "expected": 200},
        ],
    },
}
WHITELIST_MONITOR_LOG_MAX_BYTES = 256 * 1024
WHITELIST_MONITOR_EVENT_LIMIT = 200
WHITELIST_MONITOR_ENDPOINT_LIMIT = 10
WHITELIST_MONITOR_YANDEX_RELAY_URL = "https://translate.yandex.ru/translate"
WHITELIST_FALLBACK_MARKER = "webmihomo-whitelist:"
WHITELIST_AUTO_ACTION_COOLDOWN_SECONDS = 15 * 60
WHITELIST_DOMAIN_SOURCE_NAME = "hxehex/russia-mobile-internet-whitelist"
WHITELIST_DOMAIN_SOURCE_URL = (
    "https://raw.githubusercontent.com/"
    "hxehex/russia-mobile-internet-whitelist/main/whitelist.txt"
)
WHITELIST_DOMAIN_SOURCE_PAGE = (
    "https://github.com/hxehex/russia-mobile-internet-whitelist"
)
WHITELIST_DOMAIN_REFRESH_SECONDS = 24 * 60 * 60
WHITELIST_DOMAIN_RETRY_SECONDS = 60 * 60
WHITELIST_DOMAIN_STALE_SECONDS = 48 * 60 * 60
WHITELIST_DOMAIN_MAX_BYTES = 512 * 1024
WHITELIST_DOMAIN_MIN_COUNT = 100
WHITELIST_DOMAIN_MAX_COUNT = 5000
WHITELIST_MONITOR_POSITIVE_ENDPOINTS = [
    {"id": "allowed-ya", "name": "Яндекс", "url": "https://ya.ru/", "enabled": True},
    {"id": "allowed-gosuslugi", "name": "Госуслуги", "url": "https://www.gosuslugi.ru/", "enabled": True},
]
WHITELIST_MONITOR_CONTROL_ENDPOINTS = [
    {
        "id": "control-truenetwork",
        "name": "TrueNetwork mirror",
        "url": "https://mirror.truenetwork.ru/robots.txt",
        "enabled": True,
    },
    {
        "id": "control-neftm",
        "name": "Neftm mirror",
        "url": "https://mirror.neftm.ru/debian/project/trace/mirror.neftm.ru",
        "enabled": True,
    },
    {
        "id": "control-selectel",
        "name": "Selectel Speedtest",
        "url": "https://speedtest.selectel.ru/robots.txt",
        "enabled": True,
    },
]
DNS_LAB_LOG_MAX_BYTES = 4 * 1024 * 1024
DNS_LAB_EVENT_LIMIT = 576
DNS_LAB_STATUS_EVENT_LIMIT = 48
DNS_LAB_QUERY_NAME = "example.com"
DNS_LAB_PLAIN_TARGETS = [
    {"id": "yandex", "label": "Яндекс DNS", "address": "77.88.8.8"},
    {"id": "cloudflare", "label": "Cloudflare DNS", "address": "1.1.1.1"},
    {"id": "google", "label": "Google DNS", "address": "8.8.8.8"},
]
DNS_LAB_ENCRYPTED_TARGETS = [
    {
        "id": "cloudflare",
        "label": "Cloudflare",
        "address": "1.1.1.1",
        "hostname": "cloudflare-dns.com",
        "dohPath": "/dns-query?name=example.com&type=A",
    },
    {
        "id": "google",
        "label": "Google",
        "address": "8.8.8.8",
        "hostname": "dns.google",
        "dohPath": "/resolve?name=example.com&type=A",
    },
]

DNS_PROTECTION_PORT = 1053
DNS_PROTECTION_LOCAL_PORT = 41100
DNS_PROTECTION_LEASE_SECONDS = 30
DNS_PROTECTION_REFRESH_SECONDS = 5
DNS_PROTECTION_EVENT_LIMIT = 100
DNS_PROTECTION_MARKER_BEGIN = "# mihui-protected-dns: begin"
DNS_PROTECTION_MARKER_END = "# mihui-protected-dns: end"
DNS_PROTECTION_CHAIN4 = "MIHUI_DNS4"
DNS_PROTECTION_CHAIN6 = "MIHUI_DNS6"
DNS_PROTECTION_SET4 = "MIHUI_DNS_READY4"
DNS_PROTECTION_SET6 = "MIHUI_DNS_READY6"
DNS_PROTECTION_COMMENT = "mihui-protected-dns"
DNS_PROTECTION_UPSTREAMS = (
    "https://1.1.1.1/dns-query",
    "https://8.8.8.8/dns-query",
)
DNS_PROTECTION_BOOTSTRAP = ("1.1.1.1", "8.8.8.8")
DNS_PROTECTION_PROXY_RESOLVER = "udp://127.0.0.1:53"
DNS_SMART_GROUP = "DNS-SMART"
DNS_PROTECTION_LOCAL_NAMES = ("*", "+.lan", "+.localdomain", "+.home.arpa")
DNS_WHITELIST_BEGIN = "    # mihui-whitelist-dns: begin"
DNS_WHITELIST_END = "    # mihui-whitelist-dns: end"
DNS_WHITELIST_SERVERS = (
    "tls://77.88.8.88#DIRECT&name-cert-verify=safe.dot.dns.yandex.net",
    "tls://77.88.8.2#DIRECT&name-cert-verify=safe.dot.dns.yandex.net",
)


update_lock = threading.Lock()
config_write_lock = threading.RLock()
update_state = {
    "running": False,
    "ok": None,
    "phase": "idle",
    "progress": None,
    "message": "idle",
    "startedAt": None,
    "finishedAt": None,
    "output": "",
}
component_action_lock = threading.Lock()
component_state_lock = threading.Lock()
component_action_state = {
    "running": False,
    "ok": None,
    "component": "",
    "action": "",
    "target": "",
    "phase": "idle",
    "message": "",
    "startedAt": None,
    "finishedAt": None,
    "output": "",
}
component_release_cache_lock = threading.Lock()
component_release_cache = {"checkedAt": 0, "catalog": {}}
github_api_lock = threading.RLock()
github_api_states = {}
github_release_cache = {}
xkeen_files_lock = threading.Lock()
rci_token_lock = threading.Lock()
rci_retry_after = {}
xkeen_command_jobs_lock = threading.Lock()
xkeen_command_jobs = {}
resource_smart_support_cache = {}
resource_smart_support_lock = threading.Lock()
resource_monitor_lock = threading.Lock()
group_replace_lock = threading.Lock()
group_selection_lock = threading.Lock()
# Short-lived undo and rejected choices. Never write node names to flash here.
group_replacements = {}
GROUP_RETRY_SECONDS = 600
resource_monitor_state_lock = threading.Lock()
resource_monitor_log_prune_lock = threading.Lock()
resource_monitor_log_pruned_at = {}
resource_monitor_job_state = {
    "running": False,
    "services": [],
    "startedAt": None,
    "finishedAt": None,
}
whitelist_monitor_lock = threading.Lock()
whitelist_monitor_state_lock = threading.Lock()
whitelist_monitor_job_state = {
    "running": False,
    "startedAt": None,
    "finishedAt": None,
}
whitelist_domain_list_lock = threading.Lock()
whitelist_domain_list_state_lock = threading.Lock()
whitelist_domain_list_job_state = {
    "running": False,
    "startedAt": None,
    "finishedAt": None,
}
dns_lab_lock = threading.Lock()
dns_lab_state_lock = threading.Lock()
dns_lab_job_state = {
    "running": False,
    "startedAt": None,
    "finishedAt": None,
    "error": "",
}
dns_protection_lock = threading.Lock()
dns_operation_lock = threading.Lock()
atomic_write_lock = threading.Lock()
dns_protection_health_lock = threading.Lock()
dns_protection_health = {
    "firewallReady": False,
    "leaseHealthy": False,
    "lastProbeAt": None,
    "lastFirewallCheckAt": None,
    "consecutiveFailures": 0,
    "message": "",
}
xray_provider_adapter_slots = threading.BoundedSemaphore(2)
xray_provider_adapter_status_lock = threading.Lock()
xray_provider_adapter_statuses = {}
UI_ASSET_NO_CACHE_PATHS = {"/", "/index.html", "/app.js", "/styles.css", "/mihomo-editor.html"}


class XrayProviderError(ValueError):
    def __init__(self, code, message, status=HTTPStatus.UNPROCESSABLE_ENTITY, source_count=0, skipped=None):
        super().__init__(message)
        self.code = code
        self.status = status
        self.source_count = source_count
        self.skipped = list(skipped or [])


class MihuiHandler(SimpleHTTPRequestHandler):
    app_dir: Path

    def end_headers(self):
        route = self.path.split("?", 1)[0]
        if route in UI_ASSET_NO_CACHE_PATHS:
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        route = self.path.split("?", 1)[0]
        if route in {PROVIDER_ADAPTER_PATH, PROVIDER_ADAPTER_HWID_PATH, XRAY_PROVIDER_ADAPTER_PATH, "/api/rci/token"}:
            original_requestline = self.requestline
            self.requestline = f"{self.command} {route} {self.request_version}"
            try:
                super().log_request(code, size)
            finally:
                self.requestline = original_requestline
            return
        super().log_request(code, size)

    def do_GET(self):
        route = self.path.split("?", 1)[0]
        if route == "/api/config":
            self.handle_config_get()
            return
        if route == "/api/backups":
            self.handle_backups_get()
            return
        if route == "/api/router/uis":
            self.handle_router_uis_get()
            return
        if route == "/api/update/check":
            self.handle_update_check()
            return
        if route == "/api/update/status":
            self.send_json(HTTPStatus.OK, snapshot_update_state(self.app_dir))
            return
        if route == "/api/github/status":
            self.send_json(HTTPStatus.OK, {"ok": True, **get_github_status(self.app_dir)})
            return
        if route == "/api/rci/status":
            self.send_json(HTTPStatus.OK, ensure_rci_token(self.app_dir))
            return
        if route == "/api/services/status":
            self.send_json(HTTPStatus.OK, get_services_status(self.app_dir))
            return
        if route == "/api/components/status":
            force = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("force", [""])[0]
            self.send_json(
                HTTPStatus.OK,
                get_components_status(self.app_dir, force=str(force).lower() in {"1", "true", "yes"}),
            )
            return
        if route == "/api/components/job":
            self.send_json(HTTPStatus.OK, {"ok": True, "job": snapshot_component_action_state()})
            return
        if route == "/api/xkeen/network-files":
            self.handle_xkeen_network_files_get()
            return
        if route == "/api/xkeen/settings":
            self.handle_xkeen_settings()
            return
        if route == "/api/xkeen/commands":
            self.handle_xkeen_commands_get()
            return
        if route == "/api/xkeen/commands/job":
            self.handle_xkeen_command_job_get()
            return
        if route == "/api/providers/status":
            self.handle_providers_status()
            return
        if route == "/api/rule-providers/inspect":
            params = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            result = inspect_rule_provider(self.app_dir, **{
                key: params.get(key, [default])[0]
                for key, default in (("name", ""), ("query", ""), ("offset", "0"), ("limit", "50"))
            })
            self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.BAD_REQUEST, result)
            return
        if route == "/api/nodes":
            self.handle_nodes_get()
            return
        if route == "/api/groups":
            result = get_runtime_groups(self.app_dir)
            self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.BAD_GATEWAY, result)
            return
        if route == "/api/resource-monitor":
            self.handle_resource_monitor_get()
            return
        if route == "/api/whitelist-monitor":
            self.handle_whitelist_monitor_get()
            return
        if route == "/api/whitelist-monitor/domain-list":
            self.handle_whitelist_domain_list_get()
            return
        if route == "/api/dns":
            self.handle_dns_get()
            return
        if route == "/api/dns/operation":
            operation_id = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("id", [""])[0]
            self.send_json(HTTPStatus.OK, {"ok": True, "operation": get_dns_operation(self.app_dir, operation_id)})
            return
        if route in {"/api/dns-lab", "/api/dns/observation"}:
            self.handle_dns_lab_get()
            return
        if route in {PROVIDER_ADAPTER_PATH, PROVIDER_ADAPTER_HWID_PATH}:
            self.handle_provider_adapter_get(append_hwid=route == PROVIDER_ADAPTER_HWID_PATH)
            return
        if route == XRAY_PROVIDER_ADAPTER_PATH:
            self.handle_xray_provider_adapter_get()
            return

        super().do_GET()

    def do_POST(self):
        route = self.path.split("?", 1)[0]
        if route in {"/api/github/token", "/api/github/check"}:
            self.handle_github_settings(route)
            return
        if route == "/api/rci/token":
            self.handle_rci_token()
            return
        if route == "/api/config/save":
            self.handle_config_save()
            return
        if route == "/api/backups/restore":
            self.handle_backup_restore()
            return
        if route == "/api/update/start":
            self.handle_update_start()
            return
        if route == "/api/egress":
            if self.headers.get("X-Mihui-Action") != "egress-check":
                self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не подтверждена проверка IP"})
            else:
                self.send_json(HTTPStatus.OK, get_egress_info(self.app_dir))
            return
        if route == "/api/mihui/restart":
            self.handle_mihui_restart()
            return
        if route == "/api/mihui/repair":
            self.handle_mihui_repair()
            return
        if route == "/api/components/action":
            self.handle_component_action()
            return
        if route == "/api/xkeen/network-files":
            self.handle_xkeen_network_files_save()
            return
        if route == "/api/xkeen/settings":
            self.handle_xkeen_settings(save=True)
            return
        if route == "/api/xkeen/commands/run":
            self.handle_xkeen_command_run()
            return
        if route == "/api/xkeen/commands/input":
            self.handle_xkeen_command_input()
            return
        if route == "/api/xkeen/commands/stop":
            self.handle_xkeen_command_stop()
            return
        if route == "/api/config/check":
            self.handle_config_check()
            return
        if route == "/api/providers/update":
            self.handle_provider_update()
            return
        if route == "/api/groups/select":
            self.handle_group_select()
            return
        if route == "/api/groups/auto":
            self.handle_group_auto()
            return
        if route == "/api/groups/replace":
            self.handle_group_replace()
            return
        if route == "/api/resource-monitor/settings":
            self.handle_resource_monitor_settings()
            return
        if route == "/api/resource-monitor/switch":
            self.handle_resource_monitor_check(force_switch=True)
            return
        if route == "/api/resource-monitor/check":
            self.handle_resource_monitor_check()
            return
        if route == "/api/whitelist-monitor/settings":
            self.handle_whitelist_monitor_settings()
            return
        if route == "/api/whitelist-monitor/check":
            self.handle_whitelist_monitor_check()
            return
        if route == "/api/whitelist-monitor/proxy-check":
            self.handle_whitelist_monitor_proxy_check()
            return
        if route == "/api/dns/preview":
            self.handle_dns_preview()
            return
        if route == "/api/dns/action":
            self.handle_dns_action()
            return
        if route == "/api/dns/smart-group":
            self.handle_dns_smart_group()
            return
        if route in {"/api/dns-lab/settings", "/api/dns/observation/settings"}:
            self.handle_dns_lab_settings()
            return
        if route in {"/api/dns-lab/check", "/api/dns/observation/check"}:
            self.handle_dns_lab_check()
            return
        if route == "/cgi-bin/mihui-update":
            self.handle_legacy_update()
            return

        self.send_error(HTTPStatus.NOT_FOUND, "Not found")

    def handle_config_get(self):
        config_path = get_config_path(self.app_dir)
        if not config_path.is_file():
            self.send_json(
                HTTPStatus.NOT_FOUND,
                {"ok": False, "path": str(config_path), "message": "Файл конфигурации не найден"},
            )
            return

        text = config_path.read_text(encoding="utf-8", errors="replace")
        self.send_json(
            HTTPStatus.OK,
            {
                "ok": True,
                "path": str(config_path),
                "text": text,
                "revision": config_revision(text),
                "xrayProviderAdapterUrl": (
                    f"http://127.0.0.1:{self.server.server_address[1]}{XRAY_PROVIDER_ADAPTER_PATH}"
                ),
            },
        )

    def handle_config_save(self):
        payload = self.read_json_body()
        text = payload.get("text")
        expected_revision = payload.get("expectedRevision")
        if not isinstance(text, str):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Не указан текст конфигурации"})
            return
        if expected_revision is not None and not isinstance(expected_revision, str):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Версия конфигурации expectedRevision должна быть строкой"})
            return

        result = save_checked_config(self.app_dir, text, expected_revision=expected_revision)
        if not result["ok"]:
            if result.get("stage") == "conflict":
                status = HTTPStatus.CONFLICT
            elif result.get("stage") == "check":
                status = HTTPStatus.UNPROCESSABLE_ENTITY
            else:
                status = HTTPStatus.BAD_GATEWAY
            self.send_json(status, result)
            return

        self.send_json(
            HTTPStatus.OK,
            result,
        )

    def handle_backups_get(self):
        self.send_json(HTTPStatus.OK, {"ok": True, "backups": list_backups(self.app_dir)})

    def handle_backup_restore(self):
        payload = self.read_json_body()
        name = str(payload.get("name") or "")
        expected_revision = payload.get("expectedRevision")
        if expected_revision is not None and not isinstance(expected_revision, str):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Версия конфигурации expectedRevision должна быть строкой"})
            return
        backup = backup_path_by_name(self.app_dir, name)
        if not backup:
            self.send_json(HTTPStatus.NOT_FOUND, {"ok": False, "message": "Резервная копия не найдена"})
            return

        result = restore_checked_backup(self.app_dir, backup, expected_revision=expected_revision)
        if result["ok"]:
            status = HTTPStatus.OK
        elif result.get("stage") == "conflict":
            status = HTTPStatus.CONFLICT
        elif result.get("stage") == "check":
            status = HTTPStatus.UNPROCESSABLE_ENTITY
        else:
            status = HTTPStatus.BAD_GATEWAY
        self.send_json(status, result)

    def handle_router_uis_get(self):
        self.send_json(HTTPStatus.OK, {"ok": True, "items": detect_router_uis(self.app_dir, self.headers.get("Host", ""))})

    def handle_update_check(self):
        version = read_version(self.app_dir)
        latest = fetch_latest_release(get_env(self.app_dir).get("MIHUI_GITHUB_REPO", DEFAULT_GITHUB_REPO), self.app_dir)
        self.send_json(
            HTTPStatus.OK,
            {
                "ok": latest["ok"],
                "version": version,
                "latest": latest.get("tag"),
                "updateAvailable": bool(latest.get("tag") and is_newer_version(latest["tag"], version)),
                "message": latest.get("message", ""),
                "retryAt": latest.get("retryAt", 0),
                "retryable": latest.get("retryable", True),
            },
        )

    def handle_github_settings(self, route):
        if self.headers.get("X-Mihui-Action") != "github-token":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        try:
            if route == "/api/github/token":
                payload = self.read_json_body()
                if not isinstance(payload, dict):
                    raise ValueError("Некорректный токен GitHub")
                save_github_token(self.app_dir, payload.get("token"))
                result = {"ok": True, "message": "Настройка GitHub сохранена"}
            else:
                result = fetch_latest_release(
                    get_env(self.app_dir).get("MIHUI_GITHUB_REPO", DEFAULT_GITHUB_REPO), self.app_dir, force=True)
            self.send_json(HTTPStatus.OK, {**result, **get_github_status(self.app_dir)})
        except (TypeError, ValueError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Некорректный токен GitHub"})
        except OSError:
            self.send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "message": "Не удалось сохранить настройку GitHub"})

    def handle_rci_token(self):
        if self.headers.get("X-Mihui-Action") != "rci-token":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        try:
            payload = self.read_json_body()
            if not isinstance(payload, dict) or ("token" in payload and not valid_rci_token(payload["token"])):
                raise ValueError()
            result = ensure_rci_token(self.app_dir, manual_token=payload.get("token"), force=True)
            self.send_json(HTTPStatus.OK, result)
        except (TypeError, ValueError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Некорректный RCI-токен"})

    def handle_update_start(self):
        if snapshot_update_state(self.app_dir)["running"]:
            self.send_json(HTTPStatus.CONFLICT, snapshot_update_state(self.app_dir))
            return
        with update_lock:
            if update_state["running"]:
                self.send_json(HTTPStatus.CONFLICT, dict(update_state))
                return
            try:
                (self.app_dir / "update-result.json").unlink(missing_ok=True)
            except OSError:
                self.send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "message": "Не удалось сбросить состояние обновления"})
                return
            update_state.update(
                {
                    "running": True,
                    "ok": None,
                    "phase": "download",
                    "progress": None,
                    "message": "Запуск обновления",
                    "startedAt": int(time.time()),
                    "finishedAt": None,
                    "output": "",
                }
            )

        thread = threading.Thread(target=run_update_script, args=(self.app_dir,), daemon=True)
        thread.start()
        self.send_json(HTTPStatus.ACCEPTED, snapshot_update_state())

    def handle_mihui_restart(self):
        if self.headers.get("X-Mihui-Action") != "mihui-restart":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не подтверждён перезапуск MiHUI"})
            return

        try:
            schedule_mihui_restart(self.app_dir)
        except RuntimeError as error:
            self.send_json(HTTPStatus.SERVICE_UNAVAILABLE, {"ok": False, "message": str(error)})
            return

        self.send_json(HTTPStatus.ACCEPTED, {"ok": True, "message": "MiHUI перезапускается"})

    def handle_mihui_repair(self):
        if self.headers.get("X-Mihui-Action") != "mihui-repair":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не подтверждено восстановление службы MiHUI"})
            return

        try:
            backup = repair_mihui_service(self.app_dir)
        except RuntimeError as error:
            self.send_json(HTTPStatus.SERVICE_UNAVAILABLE, {"ok": False, "message": str(error)})
            return

        self.send_json(
            HTTPStatus.ACCEPTED,
            {"ok": True, "message": "Служба MiHUI восстановлена и перезапускается", "backup": backup},
        )

    def handle_component_action(self):
        if self.headers.get("X-Mihui-Action") != "components":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        try:
            payload = self.read_json_body()
            request_data = validate_component_action(self.app_dir, payload)
        except ValueError as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return

        with xkeen_command_jobs_lock, component_state_lock:
            if component_action_state["running"] or any(
                    job.get("status") in {"queued", "running"} for job in xkeen_command_jobs.values()):
                self.send_json(HTTPStatus.CONFLICT, {"ok": False, "message": "Операция с компонентом уже выполняется"})
                return
            component_action_state.update(
                {
                    "running": True,
                    "ok": None,
                    "component": request_data["component"],
                    "action": request_data["action"],
                    "target": request_data.get("target", ""),
                    "phase": "starting",
                    "message": "Подготовка операции",
                    "startedAt": int(time.time()),
                    "finishedAt": None,
                    "output": "",
                }
            )

        thread = threading.Thread(
            target=run_component_action,
            args=(self.app_dir, request_data),
            daemon=True,
        )
        thread.start()
        self.send_json(HTTPStatus.ACCEPTED, {"ok": True, "job": snapshot_component_action_state()})

    def handle_config_check(self):
        payload = self.read_json_body()
        text = payload.get("text")
        if not isinstance(text, str):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Не указан текст конфигурации"})
            return

        result = check_mihomo_config(self.app_dir, text)
        self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.UNPROCESSABLE_ENTITY, result)

    def handle_xkeen_network_files_get(self):
        try:
            result = get_xkeen_network_files(self.app_dir)
        except Exception as error:
            self.send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "message": str(error)})
            return
        self.send_json(HTTPStatus.OK, result)

    def handle_xkeen_settings(self, save=False):
        if save and self.headers.get("X-Mihui-Action") != "xkeen-settings":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Операция не подтверждена"})
            return
        try:
            if save:
                payload = self.read_json_body()
                if not component_action_lock.acquire(blocking=False):
                    raise ValueError("Дождитесь завершения операции XKeen")
                try:
                    with xkeen_command_jobs_lock:
                        if snapshot_component_action_state().get("running") or any(
                                job.get("status") in {"queued", "running"} for job in xkeen_command_jobs.values()):
                            raise ValueError("Дождитесь завершения операции XKeen")
                    with xkeen_files_lock:
                        result = save_xkeen_settings(self.app_dir, payload)
                finally:
                    component_action_lock.release()
            else:
                result = get_xkeen_settings(self.app_dir)
        except (OSError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return
        self.send_json(HTTPStatus.OK, result)

    def handle_xkeen_network_files_save(self):
        if self.headers.get("X-Mihui-Action") != "xkeen-network-files":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        try:
            payload = self.read_json_body()
            changes, restart = validate_xkeen_network_files_request(payload)
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return

        if not component_action_lock.acquire(blocking=False):
            self.send_json(HTTPStatus.CONFLICT, {"ok": False, "message": "Дождитесь завершения операции XKeen"})
            return
        try:
            with xkeen_command_jobs_lock:
                if snapshot_component_action_state().get("running") or any(
                        job.get("status") in {"queued", "running"} for job in xkeen_command_jobs.values()):
                    self.send_json(HTTPStatus.CONFLICT, {"ok": False, "message": "Дождитесь завершения операции XKeen"})
                    return
            with xkeen_files_lock:
                result = save_xkeen_network_files(self.app_dir, changes, restart=restart)
        finally:
            component_action_lock.release()
        if result["ok"]:
            status = HTTPStatus.OK
        elif result.get("errors"):
            status = HTTPStatus.UNPROCESSABLE_ENTITY
        else:
            status = HTTPStatus.BAD_GATEWAY
        self.send_json(status, result)

    def handle_providers_status(self):
        result = get_proxy_provider_statuses(self.app_dir)
        self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.BAD_GATEWAY, result)

    def handle_nodes_get(self):
        result = get_current_nodes(self.app_dir)
        self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.BAD_GATEWAY, result)

    def handle_provider_update(self):
        payload = self.read_json_body()
        name = str(payload.get("name") or "")
        if not name:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Не указано имя подписки"})
            return

        result = update_proxy_provider(self.app_dir, name)
        self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.BAD_GATEWAY, result)

    def handle_group_select(self):
        payload = self.read_json_body()
        group = str(payload.get("group") or "").strip()
        name = str(payload.get("name") or "").strip()
        if not group or not name:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Не указаны группа и имя ноды"})
            return

        result = select_proxy_group(self.app_dir, group, name)
        if result["ok"]:
            if result.get("changed"):
                start_resource_monitor_reserve_refresh(self.app_dir, group=group)
            status = HTTPStatus.OK
        elif result.get("unavailable") or result.get("uncertain"):
            status = HTTPStatus.BAD_GATEWAY
        else:
            status = HTTPStatus.UNPROCESSABLE_ENTITY
        self.send_json(status, result)

    def handle_group_auto(self):
        payload = self.read_json_body()
        group = payload.get("group")
        if not isinstance(group, str) or not group:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Не указано имя группы"})
            return
        with config_write_lock:
            result = reset_smart_proxy_group(self.app_dir, group)
        status = HTTPStatus.OK if result["ok"] else (
            HTTPStatus.BAD_GATEWAY if result.get("unavailable") or result.get("uncertain")
            else HTTPStatus.UNPROCESSABLE_ENTITY
        )
        self.send_json(status, result)

    def handle_group_replace(self):
        if self.headers.get("X-Mihui-Action") != "group-replace":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        payload = self.read_json_body()
        group = payload.get("group") if isinstance(payload, dict) else None
        if not isinstance(group, str) or not group.strip():
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Не указано имя группы"})
            return
        if not group_replace_lock.acquire(blocking=False):
            self.send_json(HTTPStatus.CONFLICT, {"ok": False, "message": "Смена сервера уже выполняется"})
            return
        try:
            options = {key: payload[key] for key in ("fixed", "undo", "expected") if key in payload}
            if any(not isinstance(value, str) for value in options.values()):
                self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Некорректные параметры смены сервера"})
                return
            result = replace_runtime_group(self.app_dir, group, **options)
        finally:
            group_replace_lock.release()
        status = HTTPStatus.OK if result["ok"] else (
            HTTPStatus.BAD_GATEWAY if result.get("unavailable") or result.get("uncertain")
            else HTTPStatus.UNPROCESSABLE_ENTITY
        )
        self.send_json(status, result)

    def handle_xkeen_commands_get(self):
        self.send_json(
            HTTPStatus.OK,
            {
                "ok": True,
                "available": bool(find_xkeen_binary(self.app_dir)),
                "groups": XKEEN_COMMAND_GROUPS,
                "activeJob": snapshot_active_xkeen_command_job(),
            },
        )

    def handle_xkeen_command_job_get(self):
        job_id = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("id", [""])[0]
        job = snapshot_xkeen_command_job(job_id)
        if job is None:
            self.send_json(HTTPStatus.NOT_FOUND, {"ok": False, "message": "Задание команды не найдено"})
            return
        self.send_json(HTTPStatus.OK, {"ok": True, "job": job})

    def handle_xkeen_command_run(self):
        if self.headers.get("X-Mihui-Action") != "xkeen-command":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        flag = str(self.read_json_body().get("flag") or "").strip()
        if flag not in XKEEN_COMMAND_FLAGS:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Эта команда не разрешена"})
            return
        if not find_xkeen_binary(self.app_dir):
            self.send_json(HTTPStatus.NOT_FOUND, {"ok": False, "message": "XKeen не найден"})
            return
        if pty is None:
            self.send_json(HTTPStatus.NOT_IMPLEMENTED, {"ok": False, "message": "PTY недоступен"})
            return

        job = start_xkeen_command_job(self.app_dir, flag)
        if job is None:
            self.send_json(HTTPStatus.CONFLICT, {"ok": False, "message": "Другая команда XKeen уже выполняется"})
            return
        self.send_json(HTTPStatus.ACCEPTED, {"ok": True, "job": job})

    def handle_xkeen_command_input(self):
        if self.headers.get("X-Mihui-Action") != "xkeen-command":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        payload = self.read_json_body()
        job_id = str(payload.get("jobId") or "").strip()
        text = payload.get("text")
        if not isinstance(text, str) or len(text) > 4096:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Некорректный ввод для команды"})
            return
        result = send_xkeen_command_input(job_id, text)
        self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.CONFLICT, result)

    def handle_xkeen_command_stop(self):
        if self.headers.get("X-Mihui-Action") != "xkeen-command":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        job_id = str(self.read_json_body().get("jobId") or "").strip()
        result = stop_xkeen_command_job(job_id)
        self.send_json(HTTPStatus.ACCEPTED if result["ok"] else HTTPStatus.CONFLICT, result)

    def handle_resource_monitor_get(self):
        self.send_json(HTTPStatus.OK, get_resource_monitor_status(self.app_dir))

    def handle_resource_monitor_settings(self):
        if self.headers.get("X-Mihui-Action") != "resource-monitor":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        try:
            settings = validate_resource_monitor_settings(self.read_json_body())
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return

        with config_write_lock, resource_monitor_lock:
            previous = load_resource_monitor_settings(self.app_dir)
            if settings["enabled"]:
                readiness = get_resource_monitor_readiness(self.app_dir, settings)
                if not readiness["ready"]:
                    self.send_json(
                        HTTPStatus.UNPROCESSABLE_ENTITY,
                        {"ok": False, "message": "Группы ресурсов не готовы", "readiness": readiness},
                    )
                    return

                for service, item in settings["services"].items():
                    old = previous["services"][service]
                    if resource_monitor_mode(item) != "prizrak" or (
                        previous["enabled"] and resource_monitor_mode(old) == "prizrak" and old["group"] == item["group"]
                    ):
                        continue
                    reset = reset_smart_proxy_group(self.app_dir, item["group"])
                    if not reset["ok"]:
                        self.send_json(HTTPStatus.BAD_GATEWAY, {
                            "ok": False,
                            "message": f"Не удалось включить автовыбор Smart для {item['group']}: {reset['message']}",
                            "reset": reset,
                        })
                        return

                proxies = load_resource_monitor_proxies(self.app_dir)
                selection = select_resource_monitor_fastest_nodes(self.app_dir, settings, proxies)
                if not selection["ok"]:
                    self.send_json(
                        HTTPStatus.BAD_GATEWAY,
                        {
                            "ok": False,
                            "message": "Mihomo не применил выбор самых быстрых нод для ресурсов",
                            "selection": selection,
                        },
                    )
                    return

            save_resource_monitor_settings(self.app_dir, settings)
        self.send_json(HTTPStatus.OK, get_resource_monitor_status(self.app_dir))

    def handle_resource_monitor_check(self, force_switch=False):
        if self.headers.get("X-Mihui-Action") != "resource-monitor":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        payload = self.read_json_body()
        service = str(payload.get("service") or "").strip().casefold()
        if (service and service not in RESOURCE_MONITOR_SERVICES) or (force_switch and not service):
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Неизвестный ресурс"})
            return

        if service and resource_monitor_mode(load_resource_monitor_settings(self.app_dir)["services"][service]) != "mihui":
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Мониторинг ресурса не настроен"})
            return
        result = start_resource_monitor_check(self.app_dir, [service] if service else None, force_switch=force_switch)
        self.send_json(HTTPStatus.ACCEPTED if result["ok"] else HTTPStatus.CONFLICT, result)

    def handle_whitelist_monitor_get(self):
        self.send_json(HTTPStatus.OK, get_whitelist_monitor_status(self.app_dir))

    def handle_whitelist_domain_list_get(self):
        status = get_whitelist_domain_list_status(self.app_dir, include_domains=True)
        self.send_json(HTTPStatus.OK, {"ok": True, **status})

    def handle_whitelist_monitor_settings(self):
        if self.headers.get("X-Mihui-Action") != "whitelist-monitor":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        try:
            settings = validate_whitelist_monitor_settings(self.read_json_body())
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return

        previous = load_whitelist_monitor_settings(self.app_dir)
        if not settings["enabled"]:
            config_path = get_config_path(self.app_dir)
            current_text = read_config_text(config_path)
            restored_text = remove_whitelist_fallback_text(current_text)
            if restored_text != current_text:
                restore = save_checked_config(
                    self.app_dir,
                    restored_text,
                    expected_revision=config_revision(current_text),
                )
                if not restore.get("ok") or not restore.get("applied"):
                    self.send_json(
                        HTTPStatus.CONFLICT,
                        {
                            "ok": False,
                            "message": restore.get(
                                "message",
                                "temporary whitelist routing could not be restored",
                            ),
                            "restore": restore,
                        },
                    )
                    return
        save_whitelist_monitor_settings(self.app_dir, settings)
        if previous["enabled"] != settings["enabled"]:
            append_whitelist_monitor_event(
                self.app_dir,
                "enabled" if settings["enabled"] else "disabled",
                "Наблюдение включено" if settings["enabled"] else "Наблюдение выключено",
            )
        self.send_json(HTTPStatus.OK, get_whitelist_monitor_status(self.app_dir))

    def handle_whitelist_monitor_check(self):
        if self.headers.get("X-Mihui-Action") != "whitelist-monitor":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        result = start_whitelist_monitor_check(self.app_dir)
        if result["ok"]:
            status = HTTPStatus.ACCEPTED
        elif result.get("disabled"):
            status = HTTPStatus.UNPROCESSABLE_ENTITY
        else:
            status = HTTPStatus.CONFLICT
        self.send_json(status, result)

    def handle_whitelist_monitor_proxy_check(self):
        if self.headers.get("X-Mihui-Action") != "whitelist-monitor":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return

        endpoint_id = str(self.read_json_body().get("endpointId") or "").strip()
        settings = load_whitelist_monitor_settings(self.app_dir)
        endpoint = next(
            (
                item
                for item in settings["controlEndpoints"]
                if item["id"] == endpoint_id and item["enabled"]
            ),
            None,
        )
        if endpoint is None:
            self.send_json(HTTPStatus.NOT_FOUND, {"ok": False, "message": "Контрольный адрес не найден"})
            return

        result = probe_whitelist_monitor_endpoint(
            self.app_dir,
            settings["proxyGroup"],
            endpoint,
            settings["timeoutMs"],
        )
        self.send_json(
            HTTPStatus.OK,
            {
                "ok": True,
                "endpointId": endpoint_id,
                "proxyGroup": settings["proxyGroup"],
                "result": result,
            },
        )

    def handle_dns_get(self):
        self.send_json(HTTPStatus.OK, get_dns_protection_status(self.app_dir))

    def handle_dns_smart_group(self):
        if self.headers.get("X-Mihui-Action") != "dns":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        try:
            request_data = validate_dns_smart_group_request(self.read_json_body())
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return
        result = create_dns_smart_group(self.app_dir, request_data)
        status = HTTPStatus.OK if result.get("ok") else (
            HTTPStatus.CONFLICT if result.get("stage") == "conflict" else
            HTTPStatus.UNPROCESSABLE_ENTITY if result.get("stage") in {"unsupported", "preflight", "check"} else
            HTTPStatus.BAD_GATEWAY
        )
        self.send_json(status, result)

    def handle_dns_preview(self):
        if self.headers.get("X-Mihui-Action") != "dns":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        try:
            request_data = validate_dns_protection_request(self.read_json_body())
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return
        result = preview_dns_protection(self.app_dir, request_data)
        self.send_json(HTTPStatus.OK if result["ok"] else HTTPStatus.UNPROCESSABLE_ENTITY, result)

    def handle_dns_action(self):
        if self.headers.get("X-Mihui-Action") != "dns":
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        try:
            request_data = validate_dns_protection_request(self.read_json_body(), require_action=True)
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return
        result = run_dns_protection_operation(self.app_dir, request_data)
        if result.get("ok"):
            status = HTTPStatus.OK
        elif result.get("stage") == "conflict":
            status = HTTPStatus.CONFLICT
        elif result.get("stage") in {"validation", "unsupported", "preflight", "probe"}:
            status = HTTPStatus.UNPROCESSABLE_ENTITY
        else:
            status = HTTPStatus.BAD_GATEWAY
        self.send_json(status, result)

    def handle_dns_lab_get(self):
        raw_limit = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("limit", [""])[0]
        try:
            event_limit = min(DNS_LAB_EVENT_LIMIT, max(1, int(raw_limit))) if raw_limit else DNS_LAB_STATUS_EVENT_LIMIT
        except ValueError:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Некорректное число записей"})
            return
        self.send_json(HTTPStatus.OK, get_dns_lab_status(self.app_dir, event_limit=event_limit))

    def handle_dns_lab_settings(self):
        if self.headers.get("X-Mihui-Action") not in {"dns-lab", "dns-observation"}:
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        try:
            settings = validate_dns_lab_settings(self.read_json_body())
        except (TypeError, ValueError) as error:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": str(error)})
            return
        save_dns_lab_settings(self.app_dir, settings)
        self.send_json(HTTPStatus.OK, get_dns_lab_status(self.app_dir))

    def handle_dns_lab_check(self):
        if self.headers.get("X-Mihui-Action") not in {"dns-lab", "dns-observation"}:
            self.send_json(HTTPStatus.FORBIDDEN, {"ok": False, "message": "Не указан служебный заголовок подтверждения операции"})
            return
        if self.path.split("?", 1)[0] == "/api/dns/observation/check" and not load_dns_lab_settings(self.app_dir)["localObservation"]:
            self.send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "message": "Сначала сохраните настройки наблюдения"})
            return
        result = start_dns_lab_check(self.app_dir)
        self.send_json(HTTPStatus.ACCEPTED if result["ok"] else HTTPStatus.CONFLICT, result)

    def handle_provider_adapter_get(self, append_hwid=False):
        if not is_loopback_address(self.client_address[0]):
            self.send_plain(HTTPStatus.FORBIDDEN, "provider adapter is loopback-only")
            return

        query = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
        source_url = (query.get("url") or [""])[0]
        try:
            body, content_type = fetch_provider_payload(
                source_url,
                build_provider_request_headers(self.headers),
                append_hwid=append_hwid,
                app_dir=self.app_dir,
            )
        except ValueError as error:
            self.send_plain(HTTPStatus.BAD_REQUEST, str(error))
            return
        except Exception as error:
            self.send_plain(HTTPStatus.BAD_GATEWAY, str(error))
            return

        self.send_provider_payload(body, content_type)

    def handle_xray_provider_adapter_get(self):
        if not is_loopback_address(self.client_address[0]):
            self.send_plain(HTTPStatus.FORBIDDEN, "provider adapter is loopback-only")
            return

        query = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
        provider_name = str((query.get("provider") or [""])[0]).strip()
        source_url = str((query.get("url") or [""])[0]).strip()
        source_kind = str((query.get("source") or ["direct"])[0]).strip().casefold()
        if not provider_name or len(provider_name) > 128 or "\n" in provider_name or "\r" in provider_name:
            self.send_plain(HTTPStatus.BAD_REQUEST, "valid provider query parameter is required")
            return
        if not source_url:
            record_xray_provider_adapter_error(provider_name, "invalid_source", "URL источника не задан")
            self.send_plain(HTTPStatus.BAD_REQUEST, "url query parameter is required")
            return
        if source_kind not in {"direct", "happ"}:
            record_xray_provider_adapter_error(provider_name, "invalid_source_kind", "Некорректный тип источника")
            self.send_plain(HTTPStatus.BAD_REQUEST, "source query parameter must be direct or happ")
            return
        if not xray_provider_adapter_slots.acquire(timeout=5):
            record_xray_provider_adapter_error(provider_name, "busy", "Обработчик временно занят")
            self.send_plain(HTTPStatus.SERVICE_UNAVAILABLE, "provider adapter is busy")
            return

        try:
            body = fetch_xray_provider_payload(
                source_url,
                build_provider_request_headers(self.headers),
                source_kind=source_kind,
            )
            yaml_body, adapter_status = convert_xray_json_provider(body, provider_name)
        except XrayProviderError as error:
            record_xray_provider_adapter_error(
                provider_name,
                error.code,
                str(error),
                source_count=error.source_count,
                skipped=error.skipped,
            )
            self.send_plain(error.status, str(error))
            return
        except Exception:
            message = "Не удалось преобразовать Xray JSON"
            record_xray_provider_adapter_error(provider_name, "conversion_failed", message)
            self.send_plain(HTTPStatus.UNPROCESSABLE_ENTITY, message)
            return
        finally:
            xray_provider_adapter_slots.release()

        record_xray_provider_adapter_status(provider_name, adapter_status)
        self.send_provider_payload(yaml_body, "text/yaml; charset=utf-8")

    def handle_legacy_update(self):
        status, headers, body, returncode = run_cgi_script(self.app_dir)
        if returncode != 0 and status == HTTPStatus.OK:
            status = HTTPStatus.INTERNAL_SERVER_ERROR
        self.send_raw_response(status, headers, body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_raw_response(self, status, headers, body):
        self.send_response(status)
        for name, value in headers:
            if name.lower() not in {"status", "connection", "transfer-encoding"}:
                self.send_header(name, value)
        if not any(name.lower() == "content-type" for name, _ in headers):
            self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_plain(self, status, text):
        body = (text.rstrip() + "\n").encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_provider_payload(self, body, content_type):
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type or "text/yaml; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def get_env(app_dir):
    env = {}
    env_file = get_env_path(app_dir)
    if not env_file.is_file():
        return env

    for line in env_file.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        env[key.strip()] = value.strip().strip('"').strip("'")
    return env


def get_env_path(app_dir):
    return Path(app_dir) / "mihui.env"


def schedule_mihui_restart(app_dir):
    init_script = Path(get_env(app_dir).get("MIHUI_INIT_SCRIPT", DEFAULT_MIHUI_INIT_SCRIPT))
    try:
        init_source = init_script.read_text(encoding="utf-8", errors="replace")
    except OSError as error:
        raise RuntimeError("Скрипт запуска MiHUI не найден") from error
    if MIHUI_INIT_OWNER_MARKER not in init_source:
        raise RuntimeError("Скрипт запуска MiHUI не распознан")

    try:
        subprocess.Popen(
            [
                "/bin/sh",
                "-c",
                'sleep 1; exec /bin/sh "$1" restart',
                "mihui-restart",
                str(init_script),
            ],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            close_fds=True,
            start_new_session=True,
        )
    except OSError as error:
        raise RuntimeError("Не удалось запустить перезапуск MiHUI") from error


def repair_mihui_service(app_dir):
    app_dir = Path(app_dir).resolve()
    init_script = Path(get_env(app_dir).get("MIHUI_INIT_SCRIPT", DEFAULT_MIHUI_INIT_SCRIPT))
    template_path = app_dir / "www" / "cgi-bin" / "mihui-service"

    try:
        current_source = init_script.read_text(encoding="utf-8", errors="replace")
    except OSError as error:
        raise RuntimeError("Скрипт запуска MiHUI не найден") from error
    if MIHUI_INIT_OWNER_MARKER not in current_source:
        raise RuntimeError("Скрипт запуска MiHUI не распознан")

    try:
        template = template_path.read_text(encoding="utf-8", errors="replace")
    except OSError as error:
        raise RuntimeError("Шаблон службы MiHUI не найден; сначала обновите MiHUI") from error
    if MIHUI_INIT_OWNER_MARKER not in template or "__MIHUI_APP_DIR__" not in template:
        raise RuntimeError("Шаблон службы MiHUI поврежден")

    rendered = template.replace("__MIHUI_APP_DIR__", shlex.quote(str(app_dir)), 1)
    backup_dir = app_dir / "backups"
    backup_name = f"S99mihui-{datetime.now().strftime('%Y%m%d-%H%M%S-%f')}.bak"
    backup_path = backup_dir / backup_name
    temporary = init_script.with_name(f".{init_script.name}.mihui.tmp")
    try:
        backup_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(str(init_script), str(backup_path))
        temporary.write_text(rendered, encoding="utf-8")
        temporary.chmod(0o755)
        os.replace(str(temporary), str(init_script))
    except OSError as error:
        temporary.unlink(missing_ok=True)
        raise RuntimeError("Не удалось заменить скрипт запуска MiHUI") from error

    schedule_mihui_restart(app_dir)
    return backup_name


def get_mihui_service_repair_status(app_dir):
    init_script = Path(get_env(app_dir).get("MIHUI_INIT_SCRIPT", DEFAULT_MIHUI_INIT_SCRIPT))
    try:
        source = init_script.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return {"managed": False, "repairRequired": False}

    managed = MIHUI_INIT_OWNER_MARKER in source
    return {
        "managed": managed,
        "repairRequired": managed and not all(marker in source for marker in MIHUI_SERVICE_FIX_MARKERS),
    }


def get_config_path(app_dir):
    return Path(get_env(app_dir).get("MIHUI_CONFIG_PATH", DEFAULT_CONFIG_PATH))


def config_revision(text):
    return hashlib.sha256(str(text or "").encode("utf-8")).hexdigest()


def read_config_text(config_path):
    if not config_path.is_file():
        return ""
    return config_path.read_text(encoding="utf-8", errors="replace")


def get_backup_dir(app_dir):
    return Path(get_env(app_dir).get("MIHUI_BACKUP_DIR", str(app_dir / "backups")))


def create_backup(app_dir, config_path):
    if not config_path.is_file():
        return None
    backup_dir = get_backup_dir(app_dir)
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup = backup_dir / f"config-{stamp}.yaml"
    shutil.copyfile(str(config_path), str(backup))
    return backup


def list_backups(app_dir):
    backup_dir = get_backup_dir(app_dir)
    if not backup_dir.is_dir():
        return []
    files = sorted(backup_dir.glob("config-*.yaml"), key=lambda path: path.stat().st_mtime, reverse=True)
    return [
        {
            "name": path.name,
            "size": path.stat().st_size,
            "mtime": int(path.stat().st_mtime),
        }
        for path in files[:5]
    ]


def prune_backups(app_dir):
    backup_dir = get_backup_dir(app_dir)
    if not backup_dir.is_dir():
        return
    files = sorted(backup_dir.glob("config-*.yaml"), key=lambda path: path.stat().st_mtime, reverse=True)
    for path in files[5:]:
        path.unlink(missing_ok=True)


def backup_path_by_name(app_dir, name):
    if "/" in name or "\\" in name or not name.startswith("config-") or not name.endswith(".yaml"):
        return None
    path = get_backup_dir(app_dir) / name
    if not path.is_file():
        return None
    return path


def write_text_atomic(path, text, mode=None):
    path = Path(path)
    with atomic_write_lock:
        descriptor, temporary = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
                stream.write(text)
                stream.flush()
                os.chmod(temporary, mode if mode is not None else (path.stat().st_mode & 0o777 if path.exists() else 0o644))
                os.fsync(stream.fileno())
            os.replace(temporary, path)
            try:
                directory = os.open(path.parent, os.O_RDONLY | getattr(os, "O_DIRECTORY", 0))
                try:
                    os.fsync(directory)
                finally:
                    os.close(directory)
            except OSError:
                pass  # Some filesystems and Windows do not support syncing directories.
        finally:
            Path(temporary).unlink(missing_ok=True)


XKEEN_NETWORK_FILE_DEFS = {
    "portProxying": {
        "name": "port_proxying.lst",
        "env": "XKEEN_PORT_PROXYING_FILE",
        "default": "",
    },
    "portExclude": {
        "name": "port_exclude.lst",
        "env": "XKEEN_PORT_EXCLUDE_FILE",
        "default": "",
    },
    "ipExclude": {
        "name": "ip_exclude.lst",
        "env": "XKEEN_IP_EXCLUDE_FILE",
        "default": "",
    },
    "xkeenConfig": {
        "name": "xkeen.json",
        "env": "XKEEN_CONFIG_FILE",
        "default": "{}\n",
    },
}


def get_xkeen_network_file_paths(app_dir):
    env = get_env(app_dir)
    base_dir = Path(env.get("MIHUI_XKEEN_DIR", DEFAULT_XKEEN_DIR))
    paths = {}
    for key, definition in XKEEN_NETWORK_FILE_DEFS.items():
        configured = env.get(definition["env"], "")
        paths[key] = Path(configured) if configured else base_dir / definition["name"]

    if base_dir == Path(DEFAULT_XKEEN_DIR) and not env.get(XKEEN_NETWORK_FILE_DEFS["ipExclude"]["env"]):
        current = paths["ipExclude"]
        legacy = Path("/opt/etc/xkeen_exclude.lst")
        if not current.exists() and legacy.exists():
            paths["ipExclude"] = legacy
    return paths


def read_xkeen_network_file(path, default=""):
    if not path.is_file():
        return default, False
    if path.stat().st_size > XKEEN_FILES_MAX_BYTES:
        raise ValueError(f"{path.name} is too large")
    return path.read_text(encoding="utf-8", errors="replace"), True


def get_xkeen_network_files(app_dir, include_secrets=False):
    paths = get_xkeen_network_file_paths(app_dir)
    contents = {}
    files = {}
    masked_error = False
    for key, definition in XKEEN_NETWORK_FILE_DEFS.items():
        text, exists = read_xkeen_network_file(paths[key], definition["default"])
        contents[key] = text
        if key == "xkeenConfig" and not include_secrets:
            try:
                text = mask_xkeen_rci_token(text)
            except ValueError:
                if has_xkeen_rci_field(text):
                    text = "// Не удалось безопасно скрыть токен. Исправьте xkeen.json на роутере.\n"
                    masked_error = True
        files[key] = {
            "name": definition["name"],
            "path": str(paths[key]),
            "text": text,
            "exists": exists,
        }

    validation = validate_xkeen_network_files(contents)
    if masked_error:
        validation["ok"] = False
        validation["errors"].append({"file": "xkeenConfig", "line": 1,
                                     "message": "Не удалось безопасно скрыть токен. Исправьте xkeen.json на роутере."})
    return {
        "ok": True,
        "available": bool(find_xkeen_binary(app_dir)),
        "directory": str(paths["portProxying"].parent),
        "files": files,
        "validation": validation,
    }


def validate_xkeen_network_files_request(payload):
    if not isinstance(payload, dict):
        raise ValueError("JSON object is required")
    files = payload.get("files")
    if not isinstance(files, dict) or not files:
        raise ValueError("files are required")
    unknown = set(files) - set(XKEEN_NETWORK_FILE_DEFS)
    if unknown:
        raise ValueError("unknown file key")

    changes = {}
    for key, text in files.items():
        if not isinstance(text, str):
            raise ValueError(f"{key} text is required")
        if len(text.encode("utf-8")) > XKEEN_FILES_MAX_BYTES:
            raise ValueError(f"{XKEEN_NETWORK_FILE_DEFS[key]['name']} is too large")
        changes[key] = text

    restart = payload.get("restart", True)
    if not isinstance(restart, bool):
        raise ValueError("restart must be boolean")
    return changes, restart


def active_xkeen_lines(text):
    return [line.strip() for line in str(text or "").splitlines() if line.strip() and not line.lstrip().startswith("#")]


def validate_xkeen_port_file(key, text):
    errors = []
    active_count = 0
    for line_number, raw in enumerate(str(text or "").splitlines(), start=1):
        value = raw.strip()
        if not value or value.startswith("#"):
            continue
        active_count += 1
        match = re.fullmatch(r"(\d+)(?:\s*[:-]\s*(\d+))?", value)
        if not match:
            errors.append({"file": key, "line": line_number, "message": "Ожидается порт или диапазон портов"})
            continue
        start = int(match.group(1))
        end = int(match.group(2) or start)
        if start < 1 or start > 65535 or end < 1 or end > 65535:
            errors.append({"file": key, "line": line_number, "message": "Порт должен быть в диапазоне 1–65535"})
        elif start > end:
            errors.append({"file": key, "line": line_number, "message": "Начало диапазона больше конца"})
    return errors, active_count


def validate_xkeen_ip_file(text):
    errors = []
    active_count = 0
    for line_number, raw in enumerate(str(text or "").splitlines(), start=1):
        value = raw.strip()
        if not value or value.startswith("#"):
            continue
        active_count += 1
        try:
            ipaddress.ip_network(value, strict=False)
        except ValueError:
            errors.append({"file": "ipExclude", "line": line_number, "message": "Ожидается IPv4/IPv6 адрес или подсеть"})
    return errors, active_count


def strip_json_comments(text):
    result = []
    index = 0
    in_string = False
    escaped = False
    source = str(text or "")
    while index < len(source):
        char = source[index]
        next_char = source[index + 1] if index + 1 < len(source) else ""
        if in_string:
            result.append(char)
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            index += 1
            continue
        if char == '"':
            in_string = True
            result.append(char)
            index += 1
            continue
        if char == "/" and next_char == "/":
            result.extend("  ")
            index += 2
            while index < len(source) and source[index] not in "\r\n":
                result.append(" ")
                index += 1
            continue
        if char == "/" and next_char == "*":
            result.extend("  ")
            index += 2
            while index < len(source):
                if source[index] == "*" and index + 1 < len(source) and source[index + 1] == "/":
                    result.extend("  ")
                    index += 2
                    break
                result.append("\n" if source[index] == "\n" else " ")
                index += 1
            continue
        result.append(char)
        index += 1
    return "".join(result)


XKEEN_RCI_MASK = "<скрыто MihUI>"


def has_xkeen_rci_field(text):
    if "rci_token" in text:
        return True
    for match in re.finditer(r'"(?:[^"\\]|\\.)*"', text):
        try:
            if json.loads(match.group()) == "rci_token":
                return True
        except ValueError:
            pass
    return False


def xkeen_rci_token_span(text):
    source = strip_json_comments(text)
    decoder = json.JSONDecoder()
    data = json.loads(source)
    if not isinstance(data, dict):
        raise ValueError("Некорректный xkeen.json")

    def member(start, name):
        index = start + 1
        found = None
        while True:
            index = re.match(r"\s*", source[index:]).end() + index
            if source[index] == "}":
                return found
            key, index = decoder.raw_decode(source, index)
            index = source.index(":", index) + 1
            index += re.match(r"\s*", source[index:]).end()
            value, end = decoder.raw_decode(source, index)
            if key == name:
                if found is not None:
                    raise ValueError("Повторяющееся поле в xkeen.json")
                found = (index, end, value)
            index = end + re.match(r"\s*", source[end:]).end()
            if source[index] == "}":
                return found
            index += 1

    xkeen = member(len(source) - len(source.lstrip()), "xkeen")
    if xkeen and isinstance(xkeen[2], dict):
        return member(xkeen[0], "rci_token")
    return None


def mask_xkeen_rci_token(text):
    span = xkeen_rci_token_span(text)
    if not span or span[2] in (None, ""):
        return text
    start, end, token = span
    masked = text[:start] + json.dumps(XKEEN_RCI_MASK, ensure_ascii=False) + text[end:]
    if isinstance(token, str) and len(token) >= 16 and token in masked:
        raise ValueError("Повторное значение токена в xkeen.json")
    return masked


def preserve_xkeen_rci_token(original, edited):
    try:
        old = xkeen_rci_token_span(original)
    except ValueError:
        if has_xkeen_rci_field(original):
            raise
        old = None
    new = xkeen_rci_token_span(edited)
    if old and old[2] not in (None, ""):
        if not new or new[2] != XKEEN_RCI_MASK:
            raise ValueError("Поле xkeen.rci_token защищено: оставьте скрытое значение без изменений.")
        return edited[:new[0]] + original[old[0]:old[1]] + edited[new[1]:]
    if new and new[2] not in (None, ""):
        raise ValueError("Настраивайте токен XKeen на роутере, не в редакторе MihUI.")
    return edited


def redact_xkeen_restart_result(result, config):
    try:
        span = xkeen_rci_token_span(config)
    except ValueError:
        return result
    token = span[2] if span else None
    if not isinstance(token, str) or not token:
        return result

    def redact(value):
        if isinstance(value, str):
            return value.replace(token, XKEEN_RCI_MASK)
        if isinstance(value, dict):
            return {key: redact(item) for key, item in value.items()}
        if isinstance(value, list):
            return [redact(item) for item in value]
        return value

    return redact(result)


def validate_xkeen_json(text):
    errors = []
    policy_count = 0
    try:
        data = json.loads(strip_json_comments(text))
    except json.JSONDecodeError as error:
        return ([{"file": "xkeenConfig", "line": error.lineno, "message": f"Некорректный JSON: {error.msg}"}], policy_count)
    if not isinstance(data, dict):
        return ([{"file": "xkeenConfig", "line": 1, "message": "Корнем xkeen.json должен быть объект"}], policy_count)

    xkeen = data.get("xkeen")
    if xkeen is not None and not isinstance(xkeen, dict):
        errors.append({"file": "xkeenConfig", "line": 1, "message": "Поле xkeen должно быть объектом"})
        return errors, policy_count
    policies = xkeen.get("policy") if isinstance(xkeen, dict) else None
    if policies is not None and not isinstance(policies, list):
        errors.append({"file": "xkeenConfig", "line": 1, "message": "Поле xkeen.policy должно быть массивом"})
        return errors, policy_count
    if isinstance(policies, list):
        policy_count = len(policies)
        for index, policy in enumerate(policies, start=1):
            if not isinstance(policy, dict) or not str(policy.get("name") or "").strip():
                errors.append({"file": "xkeenConfig", "line": 1, "message": f"У политики {index} отсутствует имя"})
    return errors, policy_count


def validate_xkeen_network_files(contents):
    errors = []
    counts = {}
    for key in ("portProxying", "portExclude"):
        file_errors, counts[key] = validate_xkeen_port_file(key, contents.get(key, ""))
        errors.extend(file_errors)
    file_errors, counts["ipExclude"] = validate_xkeen_ip_file(contents.get("ipExclude", ""))
    errors.extend(file_errors)
    file_errors, counts["xkeenConfig"] = validate_xkeen_json(contents.get("xkeenConfig", ""))
    errors.extend(file_errors)

    warnings = []
    if active_xkeen_lines(contents.get("portProxying", "")) and active_xkeen_lines(contents.get("portExclude", "")):
        warnings.append({
            "code": "port-priority",
            "message": "Порты проксирования имеют приоритет: список исключений не будет применён.",
        })
    return {"ok": not errors, "errors": errors, "warnings": warnings, "counts": counts}


def run_xkeen_restart(app_dir, binary):
    try:
        with suspend_dns_capture(app_dir):
            result = subprocess.run(
                [binary, "-restart"],
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                timeout=180,
                check=False,
            )
        output = result.stdout.decode("utf-8", "replace").strip()
    except subprocess.TimeoutExpired:
        return {"ok": False, "message": "Перезапуск XKeen превысил время ожидания", "output": ""}
    except Exception as error:
        return {"ok": False, "message": str(error), "output": ""}
    if result.returncode != 0:
        return {"ok": False, "message": output or "Не удалось перезапустить XKeen", "output": output}
    health = get_xkeen_service_status(app_dir)
    return {
        "ok": health.get("state") == "ok",
        "message": health.get("message") or ("XKeen перезапущен" if health.get("state") == "ok" else "XKeen не запустился"),
        "output": output,
        "health": health,
    }


def restore_xkeen_network_files(originals):
    errors = []
    for original in originals.values():
        path = original["path"]
        try:
            if original["exists"]:
                path.parent.mkdir(parents=True, exist_ok=True)
                write_text_atomic(path, original["text"])
            else:
                path.unlink(missing_ok=True)
        except Exception as error:
            errors.append(str(error))
    return errors


def save_xkeen_network_files(app_dir, changes, restart=True):
    current = get_xkeen_network_files(app_dir, include_secrets=True)
    if not current["available"]:
        return {"ok": False, "message": "XKeen не найден"}

    changes = dict(changes)
    if "xkeenConfig" in changes:
        errors, _ = validate_xkeen_json(changes["xkeenConfig"])
        if errors:
            return {"ok": False, "message": "Исправьте ошибки перед сохранением", "errors": errors}
        try:
            changes["xkeenConfig"] = preserve_xkeen_rci_token(
                current["files"]["xkeenConfig"]["text"], changes["xkeenConfig"])
        except ValueError:
            return {"ok": False, "message": "Не удалось безопасно сохранить xkeen.json",
                    "errors": [{"file": "xkeenConfig", "line": 1,
                                "message": "Поле rci_token должно оставаться скрытым; проверьте синтаксис JSON."}]}
    contents = {key: item["text"] for key, item in current["files"].items()}
    contents.update(changes)
    validation = validate_xkeen_network_files(contents)
    if not validation["ok"]:
        return {
            "ok": False,
            "message": "Исправьте ошибки перед сохранением",
            "errors": validation["errors"],
            "warnings": validation["warnings"],
        }

    changed_keys = [key for key in changes if changes[key] != current["files"][key]["text"]]
    if not changed_keys:
        return {"ok": True, "changed": [], "restarted": False, "validation": validation}

    paths = get_xkeen_network_file_paths(app_dir)
    originals = {
        key: {
            "path": paths[key],
            "text": current["files"][key]["text"],
            "exists": current["files"][key]["exists"],
        }
        for key in changed_keys
    }
    try:
        for key in changed_keys:
            paths[key].parent.mkdir(parents=True, exist_ok=True)
            span = xkeen_rci_token_span(changes[key]) if key == "xkeenConfig" else None
            if span and span[2]:
                write_text_atomic(paths[key], changes[key], mode=0o600)
            else:
                write_text_atomic(paths[key], changes[key])
    except Exception as error:
        restore_xkeen_network_files(originals)
        return {"ok": False, "message": f"Не удалось сохранить файлы: {error}"}

    restart_result = None
    if restart:
        binary = find_xkeen_binary(app_dir)
        restart_result = redact_xkeen_restart_result(run_xkeen_restart(app_dir, binary), contents["xkeenConfig"])
        if not restart_result["ok"]:
            rollback_errors = restore_xkeen_network_files(originals)
            rollback_restart = run_xkeen_restart(app_dir, binary)
            details = [restart_result.get("message", "Не удалось перезапустить XKeen")]
            details.extend(rollback_errors)
            if not rollback_restart["ok"]:
                details.append("Исходная конфигурация восстановлена, но повторный запуск XKeen не удался")
            return {
                "ok": False,
                "message": "Изменения отменены: " + "; ".join(filter(None, details)),
                "rolledBack": not rollback_errors,
                "restart": restart_result,
            }

    return {
        "ok": True,
        "changed": changed_keys,
        "restarted": bool(restart),
        "restart": restart_result,
        "validation": validation,
    }


def save_checked_config(app_dir, text, expected_revision=None):
    with config_write_lock:
        config_path = get_config_path(app_dir)
        current_revision = config_revision(read_config_text(config_path))
        if expected_revision is not None and expected_revision != current_revision:
            return {
                "ok": False,
                "saved": False,
                "stage": "conflict",
                "path": str(config_path),
                "currentRevision": current_revision,
                "message": "Файл конфигурации изменился после загрузки в редактор",
            }

        check = check_mihomo_config(app_dir, text)
        if not check["ok"]:
            return {
                "ok": False,
                "stage": "check",
                "message": check.get("message", "Проверка конфигурации не пройдена"),
                "check": check,
            }

        config_path.parent.mkdir(parents=True, exist_ok=True)
        backup = create_backup(app_dir, config_path)
        write_text_atomic(config_path, text)
        next_revision = config_revision(text)
        reload_result = reload_mihomo(app_dir, config_path)
        if reload_result["ok"]:
            prune_backups(app_dir)
            return {
                "ok": True,
                "saved": True,
                "applied": True,
                "path": str(config_path),
                "revision": next_revision,
                "backup": backup.name if backup else None,
                "check": check,
                "reload": reload_result,
            }

        if reload_result.get("uncertain"):
            prune_backups(app_dir)
            return {
                "ok": False,
                "saved": True,
                "applied": False,
                "uncertain": True,
                "path": str(config_path),
                "revision": next_revision,
                "backup": backup.name if backup else None,
                "check": check,
                "reload": reload_result,
                "message": "Конфигурация сохранена, но не удалось подтвердить её применение в Mihomo",
            }

        rollback = restore_config_backup(config_path, backup)
        rollback_reload = reload_mihomo(app_dir, config_path) if rollback["ok"] and backup else None
        restored_revision = config_revision(read_config_text(config_path))
        prune_backups(app_dir)
        return {
            "ok": False,
            "saved": False,
            "applied": False,
            "rolledBack": rollback["ok"],
            "path": str(config_path),
            "revision": restored_revision,
            "backup": backup.name if backup else None,
            "check": check,
            "reload": reload_result,
            "rollback": {**rollback, "reload": rollback_reload},
            "message": (
                "Mihomo не применил конфигурацию; предыдущая конфигурация восстановлена"
                if rollback["ok"]
                else "Mihomo не применил конфигурацию; восстановить предыдущую конфигурацию не удалось"
            ),
        }


def restore_checked_backup(app_dir, backup, expected_revision=None):
    with config_write_lock:
        config_path = get_config_path(app_dir)
        current_revision = config_revision(read_config_text(config_path))
        if expected_revision is not None and expected_revision != current_revision:
            return {
                "ok": False,
                "restored": False,
                "stage": "conflict",
                "path": str(config_path),
                "currentRevision": current_revision,
                "message": "Файл конфигурации изменился после загрузки в редактор",
            }

        backup_text = backup.read_text(encoding="utf-8", errors="replace")
        check = check_mihomo_config(app_dir, backup_text)
        if not check["ok"]:
            return {
                "ok": False,
                "restored": False,
                "stage": "check",
                "message": check.get("message", "Конфигурация из резервной копии не прошла проверку"),
                "check": check,
            }

        config_path.parent.mkdir(parents=True, exist_ok=True)
        current_backup = create_backup(app_dir, config_path)
        write_text_atomic(config_path, backup_text)
        restored_revision = config_revision(backup_text)
        reload_result = reload_mihomo(app_dir, config_path)
        if reload_result["ok"]:
            prune_backups(app_dir)
            return {
                "ok": True,
                "restored": True,
                "applied": True,
                "path": str(config_path),
                "revision": restored_revision,
                "restoredBackup": backup.name,
                "backup": current_backup.name if current_backup else None,
                "check": check,
                "reload": reload_result,
            }

        if reload_result.get("uncertain"):
            prune_backups(app_dir)
            return {
                "ok": False,
                "restored": True,
                "applied": False,
                "uncertain": True,
                "path": str(config_path),
                "revision": restored_revision,
                "restoredBackup": backup.name,
                "backup": current_backup.name if current_backup else None,
                "check": check,
                "reload": reload_result,
                "message": "Резервная копия восстановлена, но не удалось подтвердить её применение в Mihomo",
            }

        rollback = restore_config_backup(config_path, current_backup)
        rollback_reload = reload_mihomo(app_dir, config_path) if rollback["ok"] and current_backup else None
        rollback_revision = config_revision(read_config_text(config_path))
        prune_backups(app_dir)
        return {
            "ok": False,
            "restored": False,
            "applied": False,
            "rolledBack": rollback["ok"],
            "stage": "apply",
            "path": str(config_path),
            "revision": rollback_revision,
            "restoredBackup": backup.name,
            "backup": current_backup.name if current_backup else None,
            "check": check,
            "reload": reload_result,
            "rollback": {**rollback, "reload": rollback_reload},
            "message": (
                "Mihomo не применил резервную копию; предыдущая конфигурация восстановлена"
                if rollback["ok"]
                else "Mihomo не применил резервную копию; восстановить предыдущую конфигурацию не удалось"
            ),
        }


def restore_config_backup(config_path, backup):
    try:
        if backup:
            write_text_atomic(config_path, backup.read_text(encoding="utf-8", errors="replace"))
        else:
            config_path.unlink(missing_ok=True)
        return {"ok": True}
    except Exception as error:
        return {"ok": False, "message": str(error)}


def check_mihomo_config(app_dir, text):
    binary = find_mihomo_binary(app_dir)
    if not binary:
        return {
            "ok": True,
            "available": False,
            "message": "Исполняемый файл Mihomo не найден; проверка конфигурации пропущена",
        }

    tmp_path = None
    try:
        tmp_path = write_temp_config_for_check(app_dir, text)
        result = subprocess.run(
            [binary, "-t", "-d", str(tmp_path.parent), "-f", str(tmp_path)],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=45,
            check=False,
        )
        output = result.stdout.decode("utf-8", "replace").strip()
        return {
            "ok": result.returncode == 0,
            "available": True,
            "message": output or ("Конфигурация корректна" if result.returncode == 0 else "Проверка конфигурации не пройдена"),
            "returncode": result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {"ok": False, "available": True, "message": "Время ожидания проверки конфигурации истекло"}
    except Exception as error:
        return {"ok": False, "available": True, "message": str(error)}
    finally:
        if tmp_path:
            try:
                Path(tmp_path).unlink(missing_ok=True)
            except Exception:
                pass


def find_mihomo_binary(app_dir):
    env = get_env(app_dir)
    candidates = [
        env.get("MIHUI_MIHOMO_BIN", ""),
        "/opt/sbin/mihomo",
        "/opt/bin/mihomo",
        "/usr/bin/mihomo",
        shutil.which("mihomo") or "",
        shutil.which("clash-meta") or "",
    ]
    for candidate in candidates:
        if not candidate:
            continue
        if Path(candidate).is_file():
            return candidate
        resolved = shutil.which(candidate)
        if resolved:
            return resolved
    return ""


def write_temp_config_for_check(app_dir, text):
    config_path = get_config_path(app_dir)
    directories = [config_path.parent, Path(tempfile.gettempdir())]
    last_error = None

    for directory in directories:
        try:
            directory.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(
                "w",
                encoding="utf-8",
                prefix=".mihui-check-",
                suffix=".yaml",
                dir=str(directory),
                delete=False,
            ) as handle:
                handle.write(text)
                return Path(handle.name)
        except Exception as error:
            last_error = error

    raise last_error or RuntimeError("cannot create temporary config")


def mihomo_api_request(app_dir, path, method="GET", payload=None, timeout=10):
    env = get_env(app_dir)
    api = env.get("MIHUI_MIHOMO_API", "http://127.0.0.1:9090").rstrip("/")
    secret = env.get("MIHUI_MIHOMO_SECRET", "")
    headers = {}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
    if secret:
        headers["Authorization"] = f"Bearer {secret}"

    request = urllib.request.Request(f"{api}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        raw = response.read().decode("utf-8", "replace")
    if not raw.strip():
        return {}
    return json.loads(raw)


EGRESS_CACHE_TTL = 15
egress_lock = threading.Lock()
egress_cache = {}


def request_egress_json(port, host, path):
    # Explicit HTTP CONNECT to the local Mihomo port: never fall back to direct access.
    connection = http.client.HTTPSConnection("127.0.0.1", port, timeout=5, context=ssl.create_default_context())
    connection.set_tunnel(host, 443)
    try:
        connection.request("GET", path, headers={"Host": host, "Accept": "application/json", "User-Agent": "MihUI"})
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError("HTTP error")
        raw = response.read(65537)
        if len(raw) > 65536:
            raise ValueError("Response too large")
        return json.loads(raw)
    finally:
        connection.close()


def get_egress_info(app_dir):
    with egress_lock:
        now = int(time.time())
        key = str(app_dir)
        if egress_cache.get("key") == key and now - egress_cache["checkedAt"] < egress_cache["ttl"]:
            return {**egress_cache["result"], "cached": True}
        result = {"ok": False, "message": "Не удалось определить выходной IP через Mihomo", "checkedAt": now}
        try:
            config = mihomo_api_request(app_dir, "/configs", timeout=4)
            port = int(config.get("mixed-port") or config.get("port") or 0)
            if not 0 < port <= 65535:
                raise ValueError("HTTP proxy not enabled")
        except Exception:
            result["message"] = "HTTP/mixed-порт Mihomo недоступен"
        else:
            for host, path in (("ipapi.co", "/json/"), ("api.ip2location.io", "/"), ("api.ipify.org", "/?format=json")):
                try:
                    data = request_egress_json(port, host, path)
                    address = str(ipaddress.ip_address(data["ip"]))
                    fields = {"country": data.get("country_name"), "city": data.get("city") or data.get("city_name"),
                              "asn": data.get("asn") or data.get("as"), "organization": data.get("org") or data.get("as_name")}
                    candidate = {"ok": True, "ip": address, "source": host, "checkedAt": int(time.time()),
                              **{name: str(value)[:200] for name, value in fields.items() if value}}
                    result = candidate
                    if candidate.get("country") or host == "api.ipify.org":
                        break
                except Exception:
                    continue
        egress_cache.clear()
        egress_cache.update(key=key, checkedAt=now, ttl=EGRESS_CACHE_TTL if result["ok"] else 30, result=result)
        return result


def get_services_status(app_dir):
    return {
        "ok": True,
        "instanceId": MIHUI_INSTANCE_ID,
        "checkedAt": int(time.time()),
        "services": {
            "xkeen": get_xkeen_service_status(app_dir),
            "mihomo": get_mihomo_service_status(app_dir),
        },
    }


def get_mihomo_service_status(app_dir):
    try:
        data = mihomo_api_request(app_dir, "/version", timeout=3)
        version = str(data.get("version") or "").strip() if isinstance(data, dict) else ""
        return {
            "state": "ok",
            "message": "Mihomo отвечает",
            "detail": version,
        }
    except Exception as error:
        return {
            "state": "error",
            "message": "Mihomo не отвечает",
            "detail": str(error),
        }


def find_xkeen_binary(app_dir):
    env = get_env(app_dir)
    candidates = [
        env.get("MIHUI_XKEEN_BIN", ""),
        "/opt/bin/xkeen",
        "/opt/sbin/xkeen",
        "/usr/bin/xkeen",
        shutil.which("xkeen") or "",
    ]
    for candidate in candidates:
        if not candidate:
            continue
        if Path(candidate).is_file():
            return candidate
        resolved = shutil.which(candidate)
        if resolved:
            return resolved
    return ""


def _snapshot_xkeen_command_job_locked(job):
    return {
        "id": job["id"],
        "flag": job["flag"],
        "command": f"xkeen {job['flag']}",
        "status": job["status"],
        "output": job["output"],
        "startedAt": job["startedAt"],
        "finishedAt": job["finishedAt"],
        "exitCode": job["exitCode"],
        "error": job["error"],
    }


def _cleanup_xkeen_command_jobs_locked():
    cutoff = int(time.time()) - 3600
    stale = [
        job_id
        for job_id, job in xkeen_command_jobs.items()
        if job.get("finishedAt") and job["finishedAt"] < cutoff
    ]
    for job_id in stale:
        xkeen_command_jobs.pop(job_id, None)


def snapshot_xkeen_command_job(job_id):
    with xkeen_command_jobs_lock:
        _cleanup_xkeen_command_jobs_locked()
        job = xkeen_command_jobs.get(str(job_id or "").strip())
        return _snapshot_xkeen_command_job_locked(job) if job else None


def snapshot_active_xkeen_command_job():
    with xkeen_command_jobs_lock:
        return next(
            (_snapshot_xkeen_command_job_locked(job) for job in xkeen_command_jobs.values()
             if job.get("status") in {"queued", "running"}),
            None,
        )


def _append_xkeen_command_output(job_id, text):
    clean = strip_ansi(text)
    if not clean:
        return
    with xkeen_command_jobs_lock:
        job = xkeen_command_jobs.get(job_id)
        if not job:
            return
        combined = str(job.get("output") or "") + clean
        if len(combined) > XKEEN_COMMAND_MAX_OUTPUT_CHARS:
            combined = "[Начало журнала обрезано]\n" + combined[-XKEEN_COMMAND_MAX_OUTPUT_CHARS:]
        job["output"] = combined


def _xkeen_command_environment():
    env = os.environ.copy()
    path_parts = [part for part in str(env.get("PATH") or "").split(os.pathsep) if part]
    for directory in reversed(["/opt/sbin", "/opt/bin"]):
        if directory in path_parts:
            path_parts.remove(directory)
        path_parts.insert(0, directory)
    env["PATH"] = os.pathsep.join(path_parts)
    env.setdefault("HOME", "/opt/root" if Path("/opt/root").is_dir() else "/tmp")
    env.setdefault("TMPDIR", "/tmp")
    env.setdefault("TERM", "xterm-256color")
    return env


def _terminate_xkeen_command_process(process):
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except Exception:
        try:
            process.terminate()
        except Exception:
            return
    try:
        process.wait(timeout=1)
    except Exception:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except Exception:
            try:
                process.kill()
            except Exception:
                pass


def _run_xkeen_command_job(app_dir, job_id):
    lifecycle = ExitStack()
    master_fd = None
    slave_fd = None
    process = None
    stopped = False
    timed_out = False
    decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
    started = time.monotonic()

    try:
        binary = find_xkeen_binary(app_dir)
        if not binary:
            raise RuntimeError("XKeen не найден")
        flag = xkeen_command_jobs[job_id]["flag"]
        if flag in {"-uk", "-k"}:
            require_opkg_health()
        if flag in {"-stop", "-restart", "-um", "-uk", "-kbr", "-xray", "-mihomo"}:
            lifecycle.enter_context(suspend_dns_capture(app_dir, resume=flag != "-stop"))
        master_fd, slave_fd = pty.openpty()
        process = subprocess.Popen(
            [binary, xkeen_command_jobs[job_id]["flag"]],
            stdin=slave_fd,
            stdout=slave_fd,
            stderr=slave_fd,
            close_fds=True,
            start_new_session=True,
            env=_xkeen_command_environment(),
        )
        os.close(slave_fd)
        slave_fd = None

        with xkeen_command_jobs_lock:
            job = xkeen_command_jobs.get(job_id)
            if not job:
                return
            job.update({"status": "running", "process": process, "masterFd": master_fd})

        while True:
            with xkeen_command_jobs_lock:
                job = xkeen_command_jobs.get(job_id)
                stop_requested = not job or bool(job.get("stopRequested"))
            if stop_requested:
                stopped = True
                _terminate_xkeen_command_process(process)
                break
            if time.monotonic() - started > XKEEN_COMMAND_TIMEOUT:
                timed_out = True
                _terminate_xkeen_command_process(process)
                break

            ready, _, _ = select.select([master_fd], [], [], 0.2)
            if ready:
                try:
                    chunk = os.read(master_fd, 4096)
                except OSError:
                    chunk = b""
                if chunk:
                    _append_xkeen_command_output(job_id, decoder.decode(chunk))
                    continue
                break
            if process.poll() is not None:
                break

        _append_xkeen_command_output(job_id, decoder.decode(b"", final=True))
        try:
            exit_code = process.wait(timeout=0.5)
        except Exception:
            exit_code = process.poll()

        with xkeen_command_jobs_lock:
            job = xkeen_command_jobs.get(job_id)
            if not job:
                return
            job["exitCode"] = exit_code
            if stopped:
                job.update({"status": "stopped", "error": "Операция остановлена"})
            elif timed_out:
                job.update({"status": "error", "error": "Превышено время выполнения команды"})
            elif exit_code == 0:
                job.update({"status": "finished", "error": ""})
            else:
                job.update({"status": "error", "error": f"XKeen завершил команду с кодом {exit_code}"})
    except Exception as error:
        with xkeen_command_jobs_lock:
            job = xkeen_command_jobs.get(job_id)
            if job:
                job.update({"status": "error", "error": str(error)})
    finally:
        if process is not None and process.poll() is None:
            _terminate_xkeen_command_process(process)
        if slave_fd is not None:
            try:
                os.close(slave_fd)
            except OSError:
                pass
        if master_fd is not None:
            try:
                os.close(master_fd)
            except OSError:
                pass
        lifecycle.close()
        with xkeen_command_jobs_lock:
            job = xkeen_command_jobs.get(job_id)
            if job:
                job.update({"process": None, "masterFd": None, "finishedAt": int(time.time())})


def start_xkeen_command_job(app_dir, flag):
    with xkeen_command_jobs_lock:
        _cleanup_xkeen_command_jobs_locked()
        with component_state_lock:
            if component_action_state["running"] or component_action_lock.locked():
                return None
        if any(job.get("status") in {"queued", "running"} for job in xkeen_command_jobs.values()):
            return None
        job_id = uuid.uuid4().hex[:12]
        xkeen_command_jobs[job_id] = {
            "id": job_id,
            "flag": flag,
            "status": "queued",
            "output": "",
            "startedAt": int(time.time()),
            "finishedAt": None,
            "exitCode": None,
            "error": "",
            "process": None,
            "masterFd": None,
            "stopRequested": False,
        }
        snapshot = _snapshot_xkeen_command_job_locked(xkeen_command_jobs[job_id])

    threading.Thread(target=_run_xkeen_command_job, args=(app_dir, job_id), daemon=True).start()
    return snapshot


def send_xkeen_command_input(job_id, text):
    with xkeen_command_jobs_lock:
        job = xkeen_command_jobs.get(str(job_id or "").strip())
        if not job or job.get("status") != "running" or job.get("masterFd") is None:
            return {"ok": False, "message": "Команда уже не принимает ввод"}
        master_fd = job["masterFd"]
    try:
        os.write(master_fd, (text.rstrip("\r\n") + "\n").encode("utf-8"))
    except OSError as error:
        return {"ok": False, "message": str(error)}
    return {"ok": True}


def stop_xkeen_command_job(job_id):
    with xkeen_command_jobs_lock:
        job = xkeen_command_jobs.get(str(job_id or "").strip())
        if not job or job.get("status") not in {"queued", "running"}:
            return {"ok": False, "message": "Активная команда не найдена"}
        job["stopRequested"] = True
    return {"ok": True}


def get_xkeen_service_status(app_dir):
    binary = find_xkeen_binary(app_dir)
    if not binary:
        return {
            "state": "unavailable",
            "message": "XKeen не найден",
            "detail": "",
        }

    try:
        result = subprocess.run(
            [binary, "-status"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=XKEEN_STATUS_TIMEOUT,
            check=False,
        )
        output = result.stdout.decode("utf-8", "replace").strip()
        return {
            "state": "ok" if result.returncode == 0 else "error",
            "message": "XKeen работает" if result.returncode == 0 else "XKeen остановлен или неисправен",
            "detail": output,
        }
    except subprocess.TimeoutExpired:
        return {
            "state": "error",
            "message": "XKeen не ответил вовремя",
            "detail": "",
        }
    except Exception as error:
        return {
            "state": "error",
            "message": "Не удалось проверить XKeen",
            "detail": str(error),
        }


COMPONENT_VERSION_PATTERN = re.compile(r"^v?\d+(?:\.\d+){1,3}(?:[-._][0-9A-Za-z.-]+)?$")
ANSI_ESCAPE_PATTERN = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")


def strip_ansi(value):
    return ANSI_ESCAPE_PATTERN.sub("", str(value or ""))


def component_version_key(value):
    match = re.search(r"v?(\d+(?:\.\d+){1,3})(?:-r(\d+))?", str(value or ""), re.IGNORECASE)
    if not match:
        return ()
    parts = [int(item) for item in match.group(1).split(".")]
    return tuple(parts + [0] * (4 - len(parts)) + [int(match.group(2) or 0)])


def component_update_available(current, latest):
    current_key = component_version_key(current)
    latest_key = component_version_key(latest)
    return bool(current_key and latest_key and latest_key > current_key)


def get_xkeen_version_info(app_dir):
    binary = find_xkeen_binary(app_dir)
    if not binary:
        return {"installed": False, "version": "", "channel": "", "buildTimestamp": "", "output": ""}
    try:
        result = subprocess.run(
            [binary, "-v"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=XKEEN_STATUS_TIMEOUT,
            check=False,
        )
        output = strip_ansi(result.stdout.decode("utf-8", "replace")).strip()
    except Exception as error:
        return {"installed": True, "version": "", "channel": "", "buildTimestamp": "", "output": str(error)}

    match = re.search(
        r"\bXKeen\s+v?([0-9]+(?:\.[0-9]+){1,3})(?:\s+(Stable|Dev|Beta))?\b",
        output,
        re.IGNORECASE,
    )
    build_timestamp = normalize_xkeen_build_timestamp(output)
    return {
        "installed": True,
        "version": match.group(1) if match else "",
        "channel": match.group(2) if match and match.group(2) else "",
        "buildTimestamp": build_timestamp,
        "output": output,
    }


def normalize_xkeen_channel(value):
    channel = str(value or "").strip().lower()
    if channel == "stable":
        return "stable"
    if channel in {"beta", "dev"}:
        return "beta"
    return ""


def normalize_xkeen_build_timestamp(value):
    match = re.search(
        r"\b(20\d{2}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+MSK)\b",
        str(value or ""),
        re.IGNORECASE,
    )
    if not match:
        return ""
    timestamp = re.sub(r"\s+", " ", match.group(1).upper()).strip()
    try:
        datetime.strptime(timestamp, "%Y-%m-%d %H:%M:%S MSK")
    except ValueError:
        return ""
    return timestamp


def xkeen_beta_update_available(current_timestamp, latest_timestamp):
    current = normalize_xkeen_build_timestamp(current_timestamp)
    latest = normalize_xkeen_build_timestamp(latest_timestamp)
    if not latest:
        return False
    if not current:
        return True
    return latest > current


def xkeen_settings_capabilities(info):
    version = component_version_key(info.get("version"))
    channel = normalize_xkeen_channel(info.get("channel"))
    stamp = normalize_xkeen_build_timestamp(info.get("buildTimestamp"))
    # Early 2.3 builds did not implement these settings. Require the builds
    # containing the journal hardening and the final safe backup-rotation fix.
    stable = channel == "stable" and version >= (2, 3, 0, 0, 0)
    beta = channel == "beta" and version >= (2, 3, 0, 0, 0)
    return {
        "logging": stable or (beta and stamp >= "2026-12-30 12:58:12 MSK"),
        "backups": stable or (beta and stamp >= "2027-01-01 11:58:18 MSK"),
    }


def xkeen_settings_config(app_dir):
    path = get_xkeen_network_file_paths(app_dir)["xkeenConfig"]
    text, exists = read_xkeen_network_file(path, "{}\n")
    def unique(pairs):
        data = dict(pairs)
        if len(data) != len(pairs):
            raise ValueError("Повторяющиеся поля в xkeen.json")
        return data
    data = json.loads(strip_json_comments(text), object_pairs_hook=unique)
    if not isinstance(data, dict) or not isinstance(data.get("xkeen", {}), dict):
        raise ValueError("Некорректный xkeen.json")
    return path, text, data.get("xkeen", {}), exists


def edit_xkeen_json_setting(text, keys, value):
    # JSONC comments are replaced by spaces of the same length by the parser.
    # Replace only the requested value (or insert a missing member).
    source = strip_json_comments(text)
    decoder = json.JSONDecoder()
    start = len(source) - len(source.lstrip())
    for depth, wanted in enumerate(keys):
        index = start + 1
        count = 0
        while True:
            index += len(source[index:]) - len(source[index:].lstrip())
            if source[index] == "}":
                nested = value
                for name in reversed(keys[depth+1:]):
                    nested = {name: nested}
                insertion = (", " if count else "") + json.dumps(wanted) + ": " + json.dumps(nested, ensure_ascii=False)
                return text[:index] + insertion + text[index:]
            key, end = decoder.raw_decode(source, index)
            index = source.index(":", end) + 1
            index += len(source[index:]) - len(source[index:].lstrip())
            existing, end = decoder.raw_decode(source, index)
            if key == wanted:
                if depth == len(keys) - 1:
                    return text[:index] + json.dumps(value, ensure_ascii=False) + text[end:]
                if not isinstance(existing, dict):
                    raise ValueError("Некорректная секция настроек XKeen")
                start = index
                break
            count += 1
            index = end + len(source[end:]) - len(source[end:].lstrip())
            if source[index] == ",":
                index += 1


XKEEN_SERVICE_LOG = Path("/opt/var/log/xkeen/service.log")


def read_xkeen_service_log(app_dir, config):
    # Fixed location, no user-supplied path, no following log symlinks.
    path = XKEEN_SERVICE_LOG
    if path.parent.is_symlink() or path.is_symlink():
        raise ValueError("Небезопасный путь журнала XKeen")
    try:
        fd = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0))
    except FileNotFoundError:
        return ""
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("Журнал XKeen не является обычным файлом")
        offset = max(0, info.st_size - 64 * 1024)
        stream.seek(offset)
        body = stream.read(64 * 1024).decode("utf-8", "replace")
    if offset:
        body = body.partition("\n")[2]
    if not body.endswith("\n"):
        body = body.rpartition("\n")[0]
    tokens = (config.get("rci_token"), read_rci_token(app_dir))
    for token in tokens:
        if isinstance(token, str) and token:
            body = body.replace(token, XKEEN_RCI_MASK)
    body = re.sub(r'(?i)(\b(?:rci_token|X-NDMA-TKN)["\']?\s*[:=]\s*["\']?)[^\s"\',;]+',
                  lambda match: match.group(1) + XKEEN_RCI_MASK, body)
    return strip_ansi("\n".join(body.splitlines()[-100:]))


def get_xkeen_settings(app_dir):
    supported = xkeen_settings_capabilities(get_xkeen_version_info(app_dir))
    result = {"ok": True, "supported": supported}
    if not any(supported.values()):
        return result
    _, text, config, _ = xkeen_settings_config(app_dir)
    result["revision"] = hashlib.sha256(text.encode("utf-8")).hexdigest()
    if supported["logging"]:
        logging = config.get("logging", {})
        if not isinstance(logging, dict):
            raise ValueError("Некорректная секция logging в xkeen.json")
        mode, level, size = logging.get("mode"), logging.get("level"), logging.get("max_kb")
        result["logging"] = {"mode": mode if mode in ("syslog", "file", "off") else "syslog",
                             "level": level if level in ("notice", "warn", "err") else "notice",
                             "maxKb": size if type(size) is int and 1 <= size <= 10240 else 1024}
        try:
            result["log"] = read_xkeen_service_log(app_dir, config)
        except (OSError, ValueError) as error:
            result.update({"log": "", "logError": str(error)})
    if supported["backups"]:
        backups = config.get("backups", {})
        if not isinstance(backups, dict):
            raise ValueError("Некорректная секция backups в xkeen.json")
        count = backups.get("max_count")
        result["maxCount"] = count if type(count) is int and count >= 0 else 0
    return result


def save_xkeen_settings(app_dir, payload):
    if not isinstance(payload, dict):
        raise ValueError("Некорректные настройки XKeen")
    supported = xkeen_settings_capabilities(get_xkeen_version_info(app_dir))
    path, text, _, _ = xkeen_settings_config(app_dir)
    if payload.get("revision") != hashlib.sha256(text.encode("utf-8")).hexdigest():
        raise ValueError("xkeen.json изменился. Обновите настройки и повторите сохранение")
    if set(payload) == {"revision", "logging"} and supported["logging"]:
        logging = payload["logging"]
        if (not isinstance(logging, dict) or set(logging) != {"mode", "level", "maxKb"}
                or logging["mode"] not in ("syslog", "file", "off")
                or logging["level"] not in ("notice", "warn", "err")
                or type(logging["maxKb"]) is not int or not 1 <= logging["maxKb"] <= 10240):
            raise ValueError("Некорректные параметры журнала XKeen")
        for key, value in (("mode", logging["mode"]), ("level", logging["level"]), ("max_kb", logging["maxKb"])):
            text = edit_xkeen_json_setting(text, ("xkeen", "logging", key), value)
    elif set(payload) == {"revision", "maxCount"} and supported["backups"]:
        count = payload["maxCount"]
        if type(count) is not int or not 0 <= count <= 10000:
            raise ValueError("Число резервных копий должно быть целым от 0 до 10000")
        text = edit_xkeen_json_setting(text, ("xkeen", "backups", "max_count"), count)
    else:
        raise ValueError("Эти настройки не поддерживаются установленной сборкой XKeen")
    if validate_xkeen_json(text)[0]:
        raise ValueError("Некорректный xkeen.json после изменения")
    if path.is_symlink():
        raise ValueError("Небезопасный путь xkeen.json")
    # Do not restart XKeen or rotate anything now: its own backup code handles
    # retention only after successfully publishing a new backup.
    write_text_atomic(path, text, mode=0o600)
    return get_xkeen_settings(app_dir)


def read_mihomo_binary_version(app_dir):
    binary = find_mihomo_binary(app_dir)
    if not binary:
        return {"installed": False, "version": "", "binary": "", "output": ""}
    try:
        result = subprocess.run(
            [binary, "-v"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=5,
            check=False,
        )
        output = strip_ansi(result.stdout.decode("utf-8", "replace")).strip()
    except Exception as error:
        return {"installed": True, "version": "", "binary": binary, "output": str(error)}
    match = re.search(r"\bv?(\d+(?:\.\d+){2,3}(?:-r\d+)?)\b", output)
    return {
        "installed": True,
        "version": match.group(1) if match else "",
        "binary": binary,
        "output": output,
    }


class GithubRequestError(RuntimeError):
    def __init__(self, message, retry_at=0, retryable=False):
        super().__init__(message)
        self.retry_at = retry_at
        self.retryable = retryable


def github_app_key(app_dir):
    return str(Path(app_dir).resolve()) if app_dir is not None else ""


def read_github_token(app_dir):
    path = Path(app_dir) / "github-token" if app_dir is not None else None
    return path.read_text(encoding="utf-8").strip() if path and path.is_file() else ""


def save_github_token(app_dir, token):
    if not isinstance(token, str) or (token and not re.fullmatch(r"[A-Za-z0-9_]{20,255}", token)):
        raise ValueError("Некорректный токен GitHub")
    path = Path(app_dir) / "github-token"
    with github_api_lock:
        if token:
            fd, temporary = tempfile.mkstemp(prefix=".github-token-", dir=app_dir)
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as output:
                    output.write(token + "\n")
                os.chmod(temporary, 0o600)
                os.replace(temporary, path)
            finally:
                Path(temporary).unlink(missing_ok=True)
        else:
            path.unlink(missing_ok=True)
        key = github_app_key(app_dir)
        github_api_states.pop(key, None)
        for cache_key in list(github_release_cache):
            if cache_key[0] == key:
                github_release_cache.pop(cache_key)
        invalidate_component_release_cache()


def get_github_status(app_dir):
    with github_api_lock:
        return {"configured": bool(read_github_token(app_dir)),
                **github_api_states.get(github_app_key(app_dir), {})}


def github_retry_at(headers, now):
    retry_after = str(headers.get("retry-after") or "").strip()
    try:
        retry_at = now + max(0, int(retry_after))
    except ValueError:
        try:
            retry_at = int(parsedate_to_datetime(retry_after).timestamp()) if retry_after else 0
        except (ValueError, TypeError, OverflowError):
            retry_at = 0
    if headers.get("x-ratelimit-remaining") == "0":
        try:
            retry_at = max(retry_at, int(headers.get("x-ratelimit-reset") or 0) + 1)
        except ValueError:
            pass
    return retry_at if retry_at > now else 0


def fetch_github_metadata(app_dir, url, max_bytes):
    if urllib.parse.urlsplit(url)[:2] != ("https", "api.github.com"):
        raise ValueError("Некорректный адрес GitHub API")
    with github_api_lock:
        status = github_api_states.setdefault(github_app_key(app_dir), {})
        now = int(time.time())
        retry_at = int(status.get("retryAt") or 0)
        if retry_at > now:
            raise GithubRequestError("Лимит GitHub исчерпан. Дождитесь сброса квоты.", retry_at)
        retry_at = 0
        token = read_github_token(app_dir)
        request = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "MihUI"})
        if token:
            # Redirects must not forward the credential to another origin.
            request.add_unredirected_header("Authorization", f"Bearer {token}")
        headers = {}
        try:
            body = fetch_component_metadata(request, max_bytes, headers)
        except urllib.error.HTTPError as error:
            headers = {name.lower(): str(value) for name, value in (error.headers or {}).items()}
            retry_at = github_retry_at(headers, int(time.time()))
            error_body = error.read(4096).decode("utf-8", "replace") if error.fp else ""
            error.close()
            if error.code == 429 or (error.code == 403 and (retry_at or "rate limit" in (str(error) + error_body).lower())):
                retry_at = retry_at or int(time.time()) + 60
                message = "Лимит GitHub исчерпан. Дождитесь сброса квоты."
            elif error.code == 401:
                message = "GitHub отклонил токен. Проверьте срок действия и права доступа."
            else:
                message = f"GitHub вернул HTTP {error.code}"
            status.update(lastCheckOk=False, lastError=message)
            raise GithubRequestError(message, retry_at, error.code >= 500) from None
        except Exception as error:
            message = str(error).replace(token, "[скрыто]") if token else str(error)
            status.update(checkedAt=int(time.time()), lastCheckOk=False, lastError=message)
            raise GithubRequestError(message, retryable=True) from None
        else:
            status.update(lastCheckOk=True, lastError="")
            return body
        finally:
            checked_at = int(time.time())
            for header, field in (("x-ratelimit-limit", "limit"), ("x-ratelimit-remaining", "remaining"),
                                  ("x-ratelimit-reset", "resetAt")):
                if str(headers.get(header, "")).isdigit():
                    status[field] = int(headers[header])
            status["checkedAt"] = checked_at
            status["retryAt"] = max(github_retry_at(headers, checked_at), retry_at)


def fetch_component_metadata(request, max_bytes, response_headers=None):
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            body = response.read(max_bytes + 1)
            if response_headers is not None:
                response_headers.update({name.lower(): str(value) for name, value in response.headers.items()})
    except urllib.error.URLError as error:
        if not isinstance(error.reason, socket.gaierror):
            raise
        # The numeric DoH endpoint does not depend on the failed system resolver.
        command = ["curl", *COMPONENT_DNS_FALLBACK_ARGS, "--fail", "--silent", "--show-error", "--location",
                   "--proto", "=https", "--proto-redir", "=https",
                   "--connect-timeout", "8", "--max-time", "15",
                   "--max-filesize", str(max_bytes)]
        for name, value in request.header_items():
            command.extend(["--header", f"{name}: {value}"])
        command.append(request.full_url)
        with tempfile.TemporaryDirectory(prefix="mihui-headers-") as directory:
            headers_path = Path(directory) / "headers"
            if response_headers is not None:
                command[-1:-1] = ["--dump-header", str(headers_path)]
            result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                    timeout=20, check=False, env=_xkeen_command_environment())
            status_code = 0
            if response_headers is not None and headers_path.is_file():
                for line in headers_path.read_text(encoding="utf-8", errors="replace").splitlines():
                    if line.startswith("HTTP/"):
                        status_code = int(line.split()[1])
                        response_headers.clear()
                    elif ":" in line:
                        name, value = line.split(":", 1)
                        response_headers[name.lower()] = value.strip()
            if result.returncode == 22 and status_code >= 400:
                raise urllib.error.HTTPError(request.full_url, status_code, "GitHub API error", response_headers, None)
        if result.returncode:
            raise RuntimeError("Проверка через резервный DNS не удалась: " +
                               result.stderr.decode("utf-8", "replace").strip()) from error
        body = result.stdout
    if len(body) > max_bytes:
        raise ValueError("Ответ проверки обновлений превышает допустимый размер")
    return body


def fetch_component_releases(repo, limit=10, app_dir=None):
    data = json.loads(fetch_github_metadata(app_dir,
        f"https://api.github.com/repos/{repo}/releases?per_page={int(limit)}", 4 * 1024 * 1024).decode("utf-8"))
    versions = []
    for item in data if isinstance(data, list) else []:
        if not isinstance(item, dict) or item.get("draft") or item.get("prerelease"):
            continue
        tag = str(item.get("tag_name") or "").strip()
        if not COMPONENT_VERSION_PATTERN.fullmatch(tag):
            continue
        versions.append(tag)
        if len(versions) >= limit:
            break
    return versions


def parse_xkeen_beta_archive(body):
    if not body or len(body) > XKEEN_BETA_ARCHIVE_MAX_BYTES:
        raise ValueError("Некорректный размер архива XKeen Beta")
    try:
        archive = tarfile.open(fileobj=io.BytesIO(body), mode="r:gz")
    except tarfile.TarError as error:
        raise ValueError("Архив XKeen Beta повреждён или имеет неверный формат") from error

    with archive:
        member = next(
            (
                item
                for item in archive.getmembers()
                if (item.name[2:] if item.name.startswith("./") else item.name)
                == "_xkeen/01_info/01_info_variable.sh"
            ),
            None,
        )
        if not member or not member.isfile() or member.size > 64 * 1024:
            raise ValueError("В архиве XKeen Beta отсутствуют сведения о сборке")
        source = archive.extractfile(member)
        if source is None:
            raise ValueError("Не удалось прочитать сведения о сборке XKeen Beta")
        text = source.read(64 * 1024 + 1).decode("utf-8", "replace")

    def assignment(name):
        match = re.search(rf"^{re.escape(name)}=[\"']([^\"']*)[\"']\s*$", text, re.MULTILINE)
        return match.group(1).strip() if match else ""

    version = assignment("xkeen_current_version")
    channel = normalize_xkeen_channel(assignment("xkeen_build"))
    build_timestamp = normalize_xkeen_build_timestamp(assignment("build_timestamp"))
    if not COMPONENT_VERSION_PATTERN.fullmatch(version) or channel != "beta" or not build_timestamp:
        raise ValueError("Некорректные сведения о сборке XKeen Beta")
    return {"version": version, "buildTimestamp": build_timestamp}


def fetch_xkeen_beta_build(repo):
    if not re.fullmatch(r"[0-9A-Za-z_.-]+/[0-9A-Za-z_.-]+", str(repo or "")):
        raise ValueError("Некорректный адрес репозитория XKeen на GitHub")
    request = urllib.request.Request(
        f"https://raw.githubusercontent.com/{repo}/main/test/xkeen.tar.gz",
        headers={"Accept": "application/octet-stream", "User-Agent": "MihUI"},
    )
    body = fetch_component_metadata(request, XKEEN_BETA_ARCHIVE_MAX_BYTES)
    return parse_xkeen_beta_archive(body)


def get_mihomo_core(app_dir):
    settings = read_json_file(Path(app_dir) / "mihomo-core.json", {})
    return "prizrak" if settings.get("core") == "prizrak" else "mihomo"


def get_mihomo_core_repo(app_dir, core=None):
    if (core or get_mihomo_core(app_dir)) == "prizrak":
        return PRIZRAK_GITHUB_REPO
    return get_env(app_dir).get("MIHUI_MIHOMO_GITHUB_REPO", DEFAULT_MIHOMO_GITHUB_REPO)


def save_mihomo_core(app_dir, core):
    write_text_atomic(Path(app_dir) / "mihomo-core.json", json.dumps({"core": core}) + "\n")


def get_component_release_catalog(app_dir, force=False):
    env = get_env(app_dir)
    repositories = {
        "xkeen": env.get("MIHUI_XKEEN_GITHUB_REPO", DEFAULT_XKEEN_GITHUB_REPO),
        "mihomo": get_mihomo_core_repo(app_dir),
    }
    now = int(time.time())
    with component_release_cache_lock:
        checked_at = int(component_release_cache.get("checkedAt") or 0)
        cached_catalog = component_release_cache.get("catalog") or {}
        cache_ttl = 60 if any(item.get("error") or item.get("betaError")
                             for item in cached_catalog.values()) else COMPONENT_RELEASE_CACHE_TTL
        if (checked_at and now - checked_at < (GITHUB_CHECK_MIN_INTERVAL if force else cache_ttl)
                and component_release_cache.get("repositories") == repositories):
            return dict(component_release_cache.get("catalog") or {}), checked_at

    with ThreadPoolExecutor(max_workers=3) as executor:
        release_futures = {
            name: executor.submit(fetch_component_releases, repo, app_dir=app_dir)
            for name, repo in repositories.items()
        }
        beta_future = executor.submit(fetch_xkeen_beta_build, repositories["xkeen"])
        catalog = {}
        for name, repo in repositories.items():
            result = {"repo": repo, "versions": [], "latest": "", "error": ""}
            try:
                versions = release_futures[name].result()
                result.update({"versions": versions, "latest": versions[0] if versions else ""})
            except Exception as error:
                result["error"] = str(error)
            catalog[name] = result
        try:
            beta = beta_future.result()
            catalog["xkeen"].update(
                {
                    "betaVersion": beta["version"],
                    "betaBuildTimestamp": beta["buildTimestamp"],
                    "betaError": "",
                }
            )
        except Exception as error:
            catalog["xkeen"].update(
                {"betaVersion": "", "betaBuildTimestamp": "", "betaError": str(error)}
            )

    with component_release_cache_lock:
        component_release_cache.update({"checkedAt": now, "catalog": catalog, "repositories": repositories})
    return catalog, now


def invalidate_component_release_cache():
    with component_release_cache_lock:
        component_release_cache.update({"checkedAt": 0, "catalog": {}})


def find_xkeen_ui_init_script():
    return next((path for path in XKEEN_UI_INIT_SCRIPTS if Path(path).is_file()), "")


def get_components_status(app_dir, force=False):
    catalog, checked_at = get_component_release_catalog(app_dir, force=force)
    xkeen = get_xkeen_version_info(app_dir)
    mihomo = read_mihomo_binary_version(app_dir)
    xkeen_release = catalog.get("xkeen") or {}
    mihomo_release = catalog.get("mihomo") or {}
    xkeen_channel = normalize_xkeen_channel(xkeen.get("channel"))
    if xkeen_channel == "beta":
        xkeen_latest = xkeen_release.get("betaVersion") or ""
        xkeen_latest_build = xkeen_release.get("betaBuildTimestamp") or ""
        xkeen_error = xkeen_release.get("betaError") or ""
        xkeen_update = bool(
            xkeen.get("installed")
            and xkeen_beta_update_available(xkeen.get("buildTimestamp"), xkeen_latest_build)
        )
    else:
        xkeen_latest = xkeen_release.get("latest") or ""
        xkeen_latest_build = ""
        xkeen_error = xkeen_release.get("error") or ""
        xkeen_update = bool(
            xkeen.get("installed")
            and component_update_available(xkeen.get("version"), xkeen_latest)
        )
    mihomo_update = bool(
        mihomo.get("installed")
        and component_update_available(mihomo.get("version"), mihomo_release.get("latest"))
    )
    components = {
        "xkeen": {
            "installed": bool(xkeen.get("installed")),
            "current": xkeen.get("version") or "",
            "channel": "Beta" if xkeen_channel == "beta" else "Stable" if xkeen_channel == "stable" else xkeen.get("channel") or "",
            "latest": xkeen_latest,
            "buildTimestamp": xkeen.get("buildTimestamp") or "",
            "latestBuildTimestamp": xkeen_latest_build,
            "versions": xkeen_release.get("versions") or [],
            "updateAvailable": xkeen_update,
            "error": xkeen_error,
        },
        "mihomo": {
            "installed": bool(mihomo.get("installed")),
            "core": get_mihomo_core(app_dir),
            "repo": get_mihomo_core_repo(app_dir),
            "current": mihomo.get("version") or "",
            "channel": "",
            "latest": mihomo_release.get("latest") or "",
            "versions": mihomo_release.get("versions") or [],
            "updateAvailable": mihomo_update,
            "error": mihomo_release.get("error") or "",
        },
        "xkeen-ui": {
            "installed": bool(find_xkeen_ui_init_script()),
            "updateAvailable": False,
        },
    }
    return {
        "ok": True,
        "checkedAt": checked_at,
        "components": components,
        "capabilities": {"mihomoCoreSwitch": True},
        "mihuiService": get_mihui_service_repair_status(app_dir),
        "entware": get_opkg_health(),
        "updateCount": sum(1 for item in components.values() if item["updateAvailable"]),
        "job": snapshot_component_action_state(),
    }


def validate_component_action(app_dir, payload):
    component = str((payload or {}).get("component") or "").strip().lower()
    action = str((payload or {}).get("action") or "").strip().lower()
    target = str((payload or {}).get("target") or "").strip()
    if component == "entware":
        if action not in {"check", "repair"} or target:
            raise ValueError("Неподдерживаемая операция Entware")
        if action == "repair" and (payload or {}).get("confirm") is not True:
            raise ValueError("Не подтверждено восстановление opkg")
        return {"component": component, "action": action, "target": ""}
    if component == "xkeen-ui":
        if action != "restart" or target:
            raise ValueError("Неподдерживаемая операция Xkeen-UI")
        if not find_xkeen_ui_init_script():
            raise ValueError("Служба Xkeen-UI не найдена")
        return {"component": component, "action": action, "target": ""}
    if component == "all":
        if action != "update" or target:
            raise ValueError("Эта операция не поддерживается для всех компонентов сразу")
        status = get_components_status(app_dir, force=True)
        updates = []
        xkeen = status["components"]["xkeen"]
        mihomo = status["components"]["mihomo"]
        if xkeen.get("updateAvailable"):
            updates.append({"component": "xkeen", "target": ""})
        if mihomo.get("updateAvailable") and mihomo.get("latest"):
            updates.append({"component": "mihomo", "target": mihomo["latest"]})
        if not updates:
            if mihomo.get("error"):
                label = "Prizrak-Core" if mihomo.get("core") == "prizrak" else "Mihomo"
                raise ValueError(f"Не удалось проверить релизы {label}: {mihomo['error']}")
            raise ValueError("Доступных обновлений компонентов нет")
        return {"component": component, "action": action, "target": "", "updates": updates}
    if component not in {"xkeen", "mihomo"}:
        raise ValueError("Неподдерживаемый компонент")
    if component == "xkeen" and action not in {"update", "rollback", "channel", "restart", "geo-update"}:
        raise ValueError("Неподдерживаемая операция XKeen")
    if component == "mihomo" and action not in {"update", "core", "restart", "geo-update"}:
        raise ValueError("Неподдерживаемая операция Mihomo")
    if component == "mihomo" and action == "core":
        if target not in {"mihomo", "prizrak"}:
            raise ValueError("Неподдерживаемое ядро")
        if target == get_mihomo_core(app_dir):
            raise ValueError("Выбранное ядро уже установлено")
        if target == "mihomo" and has_config_smart_groups(read_config_text(get_config_path(app_dir))):
            raise ValueError("Перед переходом на Mihomo переведите Smart-группы в MihUI или удалите их и сохраните конфиг")
        try:
            versions = fetch_component_releases(get_mihomo_core_repo(app_dir, target), app_dir=app_dir)
        except Exception as error:
            raise ValueError(f"Не удалось проверить релизы выбранного ядра: {error}") from error
        if not versions:
            raise ValueError("Нет доступного релиза выбранного ядра")
        return {"component": component, "action": action, "core": target, "target": versions[0]}
    if component == "xkeen" and action == "channel":
        target = target.lower()
        if target not in {"stable", "beta"}:
            raise ValueError("Некорректный канал обновлений XKeen")
    elif component == "xkeen" and target:
        raise ValueError("Выбор целевой версии XKeen не поддерживается")
    if component == "mihomo" and action != "update" and target:
        raise ValueError("Выбор целевой версии Mihomo не поддерживается для этой операции")
    if component == "mihomo" and action == "update":
        status = get_components_status(app_dir)
        release = status["components"]["mihomo"]
        label = "Prizrak-Core" if release.get("core") == "prizrak" else "Mihomo"
        if target and not COMPONENT_VERSION_PATTERN.fullmatch(target):
            raise ValueError(f"Некорректная версия {label}")
        if release.get("error") or (target and target.lstrip("v") not in
                                   {str(version).lstrip("v") for version in release.get("versions") or []}):
            release = get_components_status(app_dir, force=True)["components"]["mihomo"]
        if release.get("error"):
            raise ValueError(f"Не удалось проверить релизы {label}: {release['error']}")
        versions = release.get("versions") or []
        if not target:
            target = release.get("latest") or ""
        if not COMPONENT_VERSION_PATTERN.fullmatch(target):
            raise ValueError(f"Нет доступного релиза {label}")
        normalized_target = target.lstrip("v")
        allowed = {str(version).lstrip("v") for version in versions}
        if normalized_target not in allowed:
            raise ValueError(f"Версия {label} отсутствует в проверенном списке релизов")
        target = f"v{normalized_target}"
    return {"component": component, "action": action, "target": target}


def snapshot_component_action_state():
    with component_state_lock:
        return dict(component_action_state)


def update_component_action_state(**changes):
    with component_state_lock:
        component_action_state.update(changes)


def append_component_action_output(output):
    clean = strip_ansi(output).strip()
    if not clean:
        return
    with component_state_lock:
        current = str(component_action_state.get("output") or "")
        combined = f"{current}\n{clean}".strip()
        component_action_state["output"] = combined[-12000:]


def run_component_command(command, input_text=None, timeout=COMPONENT_ACTION_TIMEOUT):
    if len(command) > 1 and command[0] in XKEEN_UI_INIT_SCRIPTS and command[1] == "restart":
        return _run_component_command(command, input_text, timeout, capture_output=False)
    if len(command) > 1 and command[1] in {"-start", "-stop", "-restart"}:
        env = _xkeen_command_environment()
        env["XKEEN_FOREGROUND"] = "1"
        return _run_component_command(command, input_text, timeout, env, capture_output=command[1] == "-stop")
    if len(command) > 1 and command[1] in {"-uk", "-um"}:
        env = _xkeen_command_environment()
        if command[1] == "-uk":
            # Use XKeen's own backup even when automatic backups are disabled.
            # A separate -kb would reserve the same minute-based directory.
            env["manual_backup"] = "on"
        env["RES_OPTIONS"] = "timeout:5 attempts:2"
        candidates = [Path(env[key]) / name for key, name in (
            ("CURL_HOME", ".curlrc"), ("XDG_CONFIG_HOME", "curlrc"), ("HOME", ".curlrc")
        ) if env.get(key)]
        config = next((path.read_text(encoding="utf-8") for path in candidates if path.is_file()), "")
        with tempfile.TemporaryDirectory(prefix="mihui-curl-") as directory:
            Path(directory, ".curlrc").write_text(config + "\nipv4\n", encoding="utf-8")
            env["CURL_HOME"] = directory
            append_component_action_output("Загрузка компонентов: curl использует IPv4 для этой операции")
            append_component_action_output("DNS для этой операции: ожидание ответа 5 секунд, до 2 попыток")
            return _run_component_command(command, input_text, timeout, env)
    return _run_component_command(command, input_text, timeout)


def _run_component_command(command, input_text, timeout, env=None, capture_output=True):
    result = subprocess.run(
        command,
        input=input_text.encode("utf-8") if input_text is not None else None,
        # The background core inherits stdout; a pipe stays open until the core exits.
        stdout=subprocess.PIPE if capture_output else subprocess.DEVNULL,
        stderr=subprocess.STDOUT,
        timeout=timeout,
        check=False,
        env=env,
    )
    output = result.stdout.decode("utf-8", "replace") if capture_output else ""
    append_component_action_output(output)
    return result.returncode, output


def require_component_command(command, message, input_text=None, timeout=COMPONENT_ACTION_TIMEOUT):
    returncode, output = run_component_command(command, input_text=input_text, timeout=timeout)
    if returncode != 0:
        detail = strip_ansi(output).strip().splitlines()
        raise RuntimeError(detail[-1] if detail else message)
    return output


def probe_opkg(binary):
    outputs = []
    for argument in ("--version", "list-installed"):
        try:
            result = subprocess.run([str(binary), argument], stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT, timeout=15, check=False)
        except (OSError, subprocess.TimeoutExpired) as error:
            return {"state": "error", "message": f"Не удалось проверить opkg ({argument}): {error}"}
        if result.returncode in (-11, 139):
            return {"state": "segfault", "message": f"opkg {argument}: Segmentation fault (139)"}
        if result.returncode:
            return {"state": "error", "message": f"opkg {argument}: код {result.returncode}"}
        outputs.append(result.stdout.decode("utf-8", "replace"))
    return {"state": "ok", "message": "opkg исправен", "version": outputs[0].strip(), "packages": outputs[1]}


def opkg_repair_identity():
    # The configuration only selects an architecture, never a download host or path.
    feeds = set()
    for line in OPKG_CONFIG.read_text(encoding="utf-8").splitlines():
        fields = line.split()
        if len(fields) >= 3 and fields[:2] in (["src", "entware"], ["src/gz", "entware"]):
            feeds.add(urllib.parse.urlsplit(fields[2]).path.rstrip("/").rsplit("/", 1)[-1])
    if len(feeds) != 1 or next(iter(feeds)) not in OPKG_FEEDS:
        raise RuntimeError("Не удалось однозначно определить поддерживаемый репозиторий Entware")
    feed = next(iter(feeds))
    machine, elf_class, endian, _ = OPKG_FEEDS[feed]
    if (not platform.machine().lower().startswith(machine)
            or sys.byteorder != ("little" if endian == 1 else "big")
            or struct.calcsize("P") != (8 if elf_class == 2 else 4)):
        raise RuntimeError("Архитектура репозитория не соответствует роутеру")
    with OPKG_STATUS.open("rb") as source:
        database = source.read(OPKG_MAX_BYTES + 1)
    if len(database) > OPKG_MAX_BYTES:
        raise RuntimeError("База пакетов Entware слишком велика для безопасной проверки")
    records = [record for record in re.split(r"\n\s*\n", database.decode("utf-8", "replace"))
               if re.search(r"^Package: opkg\s*$", record, re.M)]
    versions = re.findall(r"^Version: (\S+)\s*$", records[0], re.M) if len(records) == 1 else []
    if len(versions) != 1:
        raise RuntimeError("Не удалось определить установленную версию opkg из базы пакетов")
    version = versions[0]
    revision = re.search(r"[~-]([0-9a-f]{7,40})(?:-\d+)?$", version, re.I)
    if not revision:
        raise RuntimeError("Ревизию установленного opkg нельзя надёжно проверить; требуется ручное восстановление")
    return feed, version, revision.group(1).lower(), hashlib.sha256(database).digest()


def get_opkg_health():
    if not OPKG_BINARY.is_file():
        return {"state": "unavailable", "message": "opkg не найден", "repairAvailable": False}
    result = probe_opkg(OPKG_BINARY)
    status = {"state": result["state"], "message": result["message"], "repairAvailable": False}
    if result["state"] == "segfault":
        try:
            feed, _, _, _ = opkg_repair_identity()
            status.update(repairAvailable=True, architecture=feed)
        except (OSError, ValueError, RuntimeError) as error:
            status["message"] += f". Автовосстановление недоступно: {error}"
    return status


def require_opkg_health():
    health = get_opkg_health()
    # Nonstandard/legacy installations without /opt/bin/opkg retain the native XKeen flow.
    if health["state"] == "unavailable":
        return
    if health["state"] != "ok":
        raise RuntimeError(f"{health['message']}. Обновление XKeen отменено; откройте Обслуживание → Entware")
    if shutil.disk_usage(OPKG_BINARY.parent).free < 1024 * 1024:
        raise RuntimeError("Недостаточно свободного места на разделе Entware для обновления XKeen")


def download_opkg_candidate(feed, candidate):
    if feed not in OPKG_FEEDS:
        raise RuntimeError("Неподдерживаемый репозиторий Entware")
    # No user-provided URL, curlrc, HTTP fallback, redirects or disabled TLS validation.
    result = subprocess.run(["/opt/bin/curl", "-q", "-4", "--proto", "=https", "--fail", "--silent",
                             "--show-error", "--max-time", "60", "--max-filesize", str(OPKG_MAX_BYTES),
                             "--output", str(candidate), f"https://bin.entware.net/{feed}/installer/opkg"],
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=70, check=False)
    if result.returncode or not candidate.is_file() or not 20 <= candidate.stat().st_size <= OPKG_MAX_BYTES:
        raise RuntimeError("Не удалось безопасно загрузить opkg из официального репозитория Entware")
    with candidate.open("rb") as source:
        header = source.read(20)
    _, elf_class, endian, machine = OPKG_FEEDS[feed]
    if (header[:4] != b"\x7fELF" or header[4:6] != bytes((elf_class, endian))
            or int.from_bytes(header[18:20], "little" if endian == 1 else "big") != machine):
        raise RuntimeError("Загруженный opkg не соответствует архитектуре Entware")
    candidate.chmod(0o700)


def verify_opkg_candidate(binary, version, revision):
    result = probe_opkg(binary)
    commit = re.search(r"\bopkg version\s+([0-9a-f]{7,40})\b", result.get("version", ""), re.I)
    if (result["state"] != "ok" or not commit or not commit.group(1).lower().startswith(revision)
            or f"opkg - {version}" not in result.get("packages", "").splitlines()):
        raise RuntimeError("Загруженный opkg не подтвердил установленную ревизию и чтение базы пакетов")


def ensure_opkg_idle():
    if snapshot_active_xkeen_command_job():
        raise RuntimeError("Завершите активную команду XKeen перед восстановлением opkg")
    for process in Path("/proc").glob("[0-9]*/comm"):
        try:
            if process.read_text().strip() == "opkg":
                raise RuntimeError("opkg уже выполняется; повторите восстановление позже")
        except OSError:
            continue


def sync_opkg_directory():
    descriptor = os.open(OPKG_BINARY.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def repair_opkg():
    ensure_opkg_idle()
    health = get_opkg_health()
    if health["state"] == "ok":
        append_component_action_output("opkg исправен; замена не требуется")
        return
    if health["state"] != "segfault" or not health["repairAvailable"]:
        raise RuntimeError(health["message"])
    original = OPKG_BINARY.lstat()
    if (not stat.S_ISREG(original.st_mode) or original.st_uid != 0 or original.st_mode & 0o7022
            or not 20 <= original.st_size <= OPKG_MAX_BYTES):
        raise RuntimeError("Небезопасный тип, владелец или права файла opkg; восстановление отменено")
    if shutil.disk_usage(OPKG_BINARY.parent).free < OPKG_MAX_BYTES + original.st_size:
        raise RuntimeError("Недостаточно места для временного файла и резервной копии opkg")
    identity = opkg_repair_identity()
    feed, version, revision, _ = identity
    original_hash = hashlib.sha256(OPKG_BINARY.read_bytes()).digest()
    with tempfile.TemporaryDirectory(prefix=".mihui-opkg-", dir=str(OPKG_BINARY.parent)) as folder:
        candidate = Path(folder) / "opkg"
        update_component_action_state(phase="download", message="Загружаем совместимый opkg")
        download_opkg_candidate(feed, candidate)
        verify_opkg_candidate(candidate, version, revision)
        candidate_hash = hashlib.sha256(candidate.read_bytes()).digest()
        ensure_opkg_idle()
        current = OPKG_BINARY.lstat()
        if (opkg_repair_identity() != identity or (current.st_dev, current.st_ino, current.st_mode,
                current.st_uid, current.st_gid, current.st_mtime_ns, current.st_size) != (original.st_dev,
                original.st_ino, original.st_mode, original.st_uid, original.st_gid, original.st_mtime_ns, original.st_size)
                or hashlib.sha256(OPKG_BINARY.read_bytes()).digest() != original_hash):
            raise RuntimeError("Entware изменился во время проверки; восстановление отменено")
        candidate.chmod(stat.S_IMODE(original.st_mode))
        if hasattr(os, "chown"):
            os.chown(candidate, original.st_uid, original.st_gid)
        backup = OPKG_BINARY.with_name(f"opkg.mihui-backup-{uuid.uuid4().hex}")
        shutil.copy2(OPKG_BINARY, backup)
        if hasattr(os, "chown"):
            os.chown(backup, original.st_uid, original.st_gid)
        if hashlib.sha256(backup.read_bytes()).digest() != original_hash:
            raise RuntimeError("Не удалось проверить резервную копию opkg")
        for path in (candidate, backup):
            with path.open("r+b") as source:
                os.fsync(source.fileno())
        sync_opkg_directory()
        append_component_action_output(f"Резервная копия: {backup}")
        ensure_opkg_idle()
        if opkg_repair_identity() != identity or hashlib.sha256(OPKG_BINARY.read_bytes()).digest() != original_hash:
            raise RuntimeError("Entware изменился перед заменой; восстановление отменено")
        update_component_action_state(phase="install", message="Заменяем opkg без остановки сервисов")
        os.replace(candidate, OPKG_BINARY)
        try:
            sync_opkg_directory()
            if hashlib.sha256(OPKG_BINARY.read_bytes()).digest() != candidate_hash:
                raise RuntimeError("Контрольная сумма opkg после замены не совпадает")
            verify_opkg_candidate(OPKG_BINARY, version, revision)
        except Exception as error:
            try:
                shutil.copy2(backup, candidate)
                if hasattr(os, "chown"):
                    os.chown(candidate, original.st_uid, original.st_gid)
                if hashlib.sha256(candidate.read_bytes()).digest() != original_hash:
                    raise RuntimeError("Контрольная сумма резервной копии opkg не совпадает")
                with candidate.open("r+b") as source:
                    os.fsync(source.fileno())
                os.replace(candidate, OPKG_BINARY)
                sync_opkg_directory()
            except (OSError, RuntimeError) as rollback_error:
                raise RuntimeError(f"Не удалось вернуть opkg; резервная копия: {backup}") from rollback_error
            raise RuntimeError("Проверка после замены не прошла; исходный opkg восстановлен") from error
        append_component_action_output("opkg восстановлен; версия и база пакетов проверены")


def run_component_action(app_dir, request_data):
    with component_action_lock:
        lifecycle = ExitStack()
        try:
            component = request_data["component"]
            action = request_data["action"]
            if (component == "xkeen" and action in {"update", "channel"}) or (
                    component == "all" and any(item["component"] == "xkeen" for item in request_data["updates"])):
                require_opkg_health()
            if action != "geo-update" and component not in {"xkeen-ui", "entware"}:
                lifecycle.enter_context(suspend_dns_capture(app_dir))
            if component == "entware":
                if action == "repair":
                    repair_opkg()
                else:
                    health = get_opkg_health()
                    if health["state"] != "ok":
                        raise RuntimeError(health["message"])
                    append_component_action_output(health["message"])
            elif component == "all":
                run_all_component_updates(app_dir, request_data["updates"])
            elif component == "xkeen-ui":
                run_xkeen_ui_restart()
            elif component == "xkeen" and action in {"update", "rollback", "channel"}:
                run_xkeen_component_action(app_dir, action, request_data.get("target", ""))
            elif component == "xkeen":
                run_xkeen_maintenance_action(app_dir, action)
            elif action == "update":
                run_mihomo_component_update(app_dir, request_data["target"])
            elif action == "core":
                run_mihomo_component_update(app_dir, request_data["target"], core=request_data["core"])
            else:
                run_mihomo_maintenance_action(app_dir, action)
            update_component_action_state(
                running=False,
                ok=True,
                phase="complete",
                message="Операция завершена",
                finishedAt=int(time.time()),
            )
        except Exception as error:
            append_component_action_output(str(error))
            update_component_action_state(
                running=False,
                ok=False,
                phase="failed",
                message=str(error),
                finishedAt=int(time.time()),
            )
        finally:
            lifecycle.close()
            invalidate_component_release_cache()


def run_all_component_updates(app_dir, updates):
    total = len(updates)
    for index, item in enumerate(updates, start=1):
        component = item["component"]
        label = "XKeen" if component == "xkeen" else "Mihomo"
        append_component_action_output(f"=== {label} ({index}/{total}) ===")
        update_component_action_state(
            phase="install",
            message=f"Обновляем {label} ({index} из {total})",
        )
        if component == "xkeen":
            run_xkeen_component_action(app_dir, "update")
        else:
            run_mihomo_component_update(app_dir, item["target"])


XKEEN_BACKUP_NAME = re.compile(r"\d{4}-\d{2}-\d{2}_\d{2}-\d{2}(?:-\d{2})?_xkeen_v(\d+(?:\.\d+){1,3})(?:[_-][A-Za-z0-9.-]+)?")


def xkeen_backup_candidates(app_dir):
    _, _, config, _ = xkeen_settings_config(app_dir)
    custom = config.get("backups_dir") or ""
    if custom:
        if not isinstance(custom, str) or not re.fullmatch(r"[A-Za-z0-9._/-]+", custom) or any(
                part in (".", "..") for part in custom.split("/")):
            raise ValueError("Не удалось подтвердить каталог резервных копий XKeen")
        directory = Path(custom if custom.startswith("/") else "/opt/" + custom)
        binary = Path(find_xkeen_binary(app_dir)).resolve()
        # Old builds ignore backups_dir. Do not assume they will use it.
        common = binary.parent / ".xkeen/01_info/01_info_common.sh"
        if not common.is_file() or "backups_dir_settings()" not in common.read_text(encoding="utf-8", errors="replace"):
            raise ValueError("Текущая сборка не подтверждает пользовательский каталог резервных копий")
        if (len(directory.parts) < 3 or str(directory) in {"/opt/bin", "/opt/sbin", "/opt/etc", "/opt/lib", "/opt/var", "/opt/tmp", "/opt/share", "/opt/root", "/opt/home", "/opt/usr", "/opt/libexec", "/opt/include", "/opt/mnt"}
                or directory == binary.parent or binary.parent / ".xkeen" in directory.parents):
            raise ValueError("Небезопасный каталог резервных копий XKeen")
    else:
        directory = Path("/opt/backups")
    if directory.is_symlink():
        raise ValueError("Каталог резервных копий XKeen является ссылкой")
    # Match native -kbr's selection, including unexpected directory names;
    # those must block automatic restoration rather than be filtered out.
    try:
        names = sorted(item.name for item in directory.iterdir() if "xkeen" in item.name and item.is_dir())
    except FileNotFoundError:
        names = []
    return directory, names


def xkeen_backup_identity(directory, name):
    match = XKEEN_BACKUP_NAME.fullmatch(name)
    if not match:
        raise ValueError("Непроверенное имя резервной копии XKeen")
    backup = directory / name
    modules = backup / "_xkeen"
    for path in (backup, modules, modules / "01_info"):
        if path.is_symlink() or not path.is_dir():
            raise ValueError("Неполная или небезопасная резервная копия XKeen")
    metadata = modules / "01_info/01_info_variable.sh"
    for path in (backup / "xkeen", modules / "import.sh", metadata):
        if path.is_symlink() or not path.is_file() or not path.stat().st_size:
            raise ValueError("Неполная резервная копия XKeen")
    if metadata.stat().st_size > 64 * 1024:
        raise ValueError("Некорректные сведения о резервной копии XKeen")
    text = metadata.read_text(encoding="utf-8", errors="replace")
    def assignment(key):
        result = re.search(rf"^{key}=[\"']([^\"']*)[\"']\s*$", text, re.MULTILINE)
        return result.group(1) if result else ""
    version = assignment("xkeen_current_version")
    if component_version_key(version) != component_version_key(match.group(1)):
        raise ValueError("Версия в резервной копии XKeen не совпадает с именем")
    return {"version": version, "channel": assignment("xkeen_build"),
            "buildTimestamp": normalize_xkeen_build_timestamp(assignment("build_timestamp"))}


def verify_xkeen_identity(expected, actual, check_channel=True):
    stamp = normalize_xkeen_build_timestamp(expected.get("buildTimestamp"))
    channel = normalize_xkeen_channel(expected.get("channel"))
    if (not component_version_key(expected.get("version")) or
            component_version_key(expected.get("version")) != component_version_key(actual.get("version")) or
            (stamp and stamp != normalize_xkeen_build_timestamp(actual.get("buildTimestamp"))) or
            (check_channel and channel and channel != normalize_xkeen_channel(actual.get("channel")))):
        raise RuntimeError("Версия, канал или дата сборки восстановленного XKeen не совпадают с резервной копией")


def restore_xkeen_checked(app_dir, binary, directory, name, was_running, previous=None, channel_changed=False):
    actual_directory, names = xkeen_backup_candidates(app_dir)
    if (actual_directory != directory or not names or names[-1] != name
            or any(not XKEEN_BACKUP_NAME.fullmatch(item) for item in names)):
        raise RuntimeError("Последняя копия XKeen не совпадает с копией текущей операции")
    identity = xkeen_backup_identity(directory, name)
    if previous is not None:
        verify_xkeen_identity(previous, identity, check_channel=not channel_changed)
    for script in (directory / name / "xkeen", directory / name / "_xkeen/import.sh"):
        require_component_command(["sh", "-n", str(script)], "Некорректный скрипт резервной копии XKeen", timeout=15)
    if xkeen_backup_candidates(app_dir) != (actual_directory, names):
        raise RuntimeError("Список резервных копий изменился во время проверки")
    code, output = run_component_command([binary, "-kbr"], input_text="1\n", timeout=180)
    if code:
        raise RuntimeError("Команда восстановления XKeen завершилась ошибкой")
    restored = re.search(r"успешно восстановлен\s+из:\s*([^\s]+)", strip_ansi(output), re.I)
    if restored and restored.group(1) != name:
        raise RuntimeError("XKeen восстановил другую резервную копию")
    verify_xkeen_identity(identity, get_xkeen_version_info(app_dir))
    if was_running:
        require_component_command([binary, "-start"], "Не удалось запустить восстановленный XKeen", timeout=180)
        if get_xkeen_service_status(app_dir).get("state") != "ok":
            raise RuntimeError("Восстановленный XKeen не запустился")


def cached_xkeen_update_target(app_dir, channel):
    repo = get_env(app_dir).get("MIHUI_XKEEN_GITHUB_REPO", DEFAULT_XKEEN_GITHUB_REPO)
    with component_release_cache_lock:
        if (component_release_cache.get("repositories", {}).get("xkeen") != repo or
                time.time() - component_release_cache.get("checkedAt", 0) > COMPONENT_RELEASE_CACHE_TTL):
            return {}
        release = (component_release_cache.get("catalog") or {}).get("xkeen", {})
        if channel == "beta" and not release.get("betaError"):
            return {"version": release.get("betaVersion"), "buildTimestamp": release.get("betaBuildTimestamp")}
        if channel == "stable" and not release.get("error"):
            return {"version": release.get("latest")}
    return {}


def verify_xkeen_update_version(previous, actual, channel, expected, switching=False):
    version = component_version_key(actual.get("version"))
    if not version:
        raise RuntimeError("Не удалось проверить версию XKeen")
    if channel and normalize_xkeen_channel(actual.get("channel")) != channel:
        raise RuntimeError("XKeen не переключился на выбранный канал" if switching else "Канал XKeen неожиданно изменился")
    minimum = component_version_key(expected.get("version"))
    if not switching:
        minimum = max(minimum, component_version_key(previous.get("version")))
    if version < minimum:
        raise RuntimeError("Установлена более старая версия XKeen, чем ожидалось")
    if channel == "beta":
        stamp = normalize_xkeen_build_timestamp(actual.get("buildTimestamp"))
        minimum_stamp = normalize_xkeen_build_timestamp(expected.get("buildTimestamp"))
        if not switching:
            minimum_stamp = max(minimum_stamp, normalize_xkeen_build_timestamp(previous.get("buildTimestamp")))
        if minimum_stamp and stamp < minimum_stamp:
            raise RuntimeError("Не установлена ожидаемая сборка XKeen Beta (дата сборки не совпадает)")


def run_xkeen_component_action(app_dir, action, target=""):
    binary = find_xkeen_binary(app_dir)
    if not binary:
        raise RuntimeError("XKeen не найден")
    was_running = get_xkeen_service_status(app_dir).get("state") == "ok"

    if action == "rollback":
        update_component_action_state(phase="rollback", message="Восстанавливаем последнюю копию XKeen")
        directory, names = xkeen_backup_candidates(app_dir)
        if not names:
            raise RuntimeError("Проверенная резервная копия XKeen не найдена")
        restore_xkeen_checked(app_dir, binary, directory, names[-1], was_running)
        return

    previous = get_xkeen_version_info(app_dir)
    if not component_version_key(previous.get("version")):
        raise RuntimeError("Не удалось определить текущую версию XKeen; безопасное обновление отменено")
    current_channel = normalize_xkeen_channel(previous.get("channel"))
    if action == "channel" and target == current_channel:
        raise RuntimeError("Выбранный канал XKeen уже активен")

    output = ""
    # Keep the before-update directory and names. Never restore a copy just
    # because the command printed a generic success message.
    try:
        backup_directory, previous_backups = xkeen_backup_candidates(app_dir)
    except (OSError, ValueError) as error:
        raise RuntimeError(f"Не удалось проверить каталог резервных копий XKeen: {error}") from error
    expected_channel = target if action == "channel" else current_channel
    expected = cached_xkeen_update_target(app_dir, expected_channel)
    try:
        if action == "channel":
            channel_label = "Stable" if target == "stable" else "Beta"
            update_component_action_state(phase="channel", message=f"Переключаем XKeen на канал {channel_label}")
            require_component_command(
                [binary, "-channel"],
                "Не удалось переключить канал XKeen",
                input_text="1\n",
                timeout=180,
            )
        update_component_action_state(phase="install", message="Обновляем XKeen")
        # Older XKeen builds still ask for confirmation even with the auto argument.
        code, output = run_component_command([binary, "-uk", "auto"], input_text="1\n", timeout=COMPONENT_ACTION_TIMEOUT)
        output = strip_ansi(output)
        if re.search(r"не удалось создать резервную копию XKeen|ошибка при создании резервной копии XKeen", output, re.I):
            raise RuntimeError("Не удалось создать резервную копию XKeen. Обновление отменено")
        if re.search(r"Проверка обновлений XKeen\s+отменена", output, re.IGNORECASE):
            raise RuntimeError("Обновление XKeen отменено")
        if code != 0:
            detail = [line.strip() for line in output.splitlines()
                      if line.strip() and "Очистка временных файлов" not in line]
            raise RuntimeError(detail[-1] if detail else "Не удалось обновить XKeen")
        update_component_action_state(phase="verify", message="Проверяем XKeen")
        version_info = get_xkeen_version_info(app_dir)
        verify_xkeen_update_version(previous, version_info, expected_channel, expected, action == "channel")
        if was_running and get_xkeen_service_status(app_dir).get("state") != "ok":
            raise RuntimeError("XKeen не запустился после обновления")
        if "Резервная копия XKeen создана:" not in output:
            append_component_action_output("Создание новой резервной копии не подтверждено выводом XKeen; не используйте откат без проверки копии")
    except Exception as error:
        if isinstance(error, subprocess.TimeoutExpired):
            # A native shell child may still be running after a subprocess
            # timeout. Do not race its filesystem changes with -kbr/-channel.
            raise RuntimeError("Операция XKeen превысила время ожидания; состояние неизвестно. "
                               "Автоматический откат не запущен до проверки завершения обновления") from error
        # -kbr restores the latest copy, which may be unrelated to this update.
        names = re.findall(r"Резервная копия XKeen создана:\s*([^\s]+)", output)
        rollback_error = ""
        if names:
            update_component_action_state(phase="rollback", message="Обновление не удалось, восстанавливаем XKeen")
            try:
                if (backup_directory is None or len(names) != 1 or names[0] in previous_backups):
                    raise RuntimeError("Нельзя однозначно определить новую резервную копию")
                restore_xkeen_checked(app_dir, binary, backup_directory, names[0], was_running,
                                      previous=previous, channel_changed=action == "channel")
            except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as failure:
                rollback_error = f"; безопасный автоматический откат не подтверждён: {failure}"
        # -uk takes its copy after -channel has already changed the channel.
        if (action == "channel" and current_channel
                and normalize_xkeen_channel(get_xkeen_version_info(app_dir).get("channel")) == target):
            require_component_command([binary, "-channel"], "Не удалось вернуть прежний канал XKeen", input_text="1\n", timeout=180)
            if normalize_xkeen_channel(get_xkeen_version_info(app_dir).get("channel")) != current_channel:
                raise RuntimeError(f"{error}; не удалось вернуть прежний канал XKeen") from error
        if rollback_error:
            raise RuntimeError(f"{error}{rollback_error}") from error
        raise


def run_xkeen_ui_restart():
    init_script = find_xkeen_ui_init_script()
    if not init_script:
        raise RuntimeError("Служба Xkeen-UI не найдена")
    update_component_action_state(phase="restart", message="Перезапускаем Xkeen-UI")
    require_component_command([init_script, "restart"], "Не удалось перезапустить Xkeen-UI", timeout=180)
    update_component_action_state(phase="verify", message="Проверяем запуск Xkeen-UI")
    output = require_component_command([init_script, "status"], "Не удалось проверить Xkeen-UI", timeout=10)
    if not re.search(r"Xkeen Web UI запущен, PID [1-9]\d*\.", strip_ansi(output)):
        raise RuntimeError("Xkeen-UI не подтвердил запуск после перезапуска")


def run_xkeen_maintenance_action(app_dir, action):
    binary = find_xkeen_binary(app_dir)
    if not binary:
        raise RuntimeError("XKeen не найден")
    was_running = get_xkeen_service_status(app_dir).get("state") == "ok"
    if action == "restart":
        update_component_action_state(phase="restart", message="Перезапускаем XKeen")
        require_component_command([binary, "-restart"], "Не удалось перезапустить XKeen", timeout=180)
    elif action == "geo-update":
        update_component_action_state(phase="geo-update", message="Обновляем GeoFile/GeoIPSET XKeen")
        require_component_command([binary, "-ug"], "Не удалось обновить GeoFile/GeoIPSET", timeout=600)
    else:
        raise RuntimeError("Неподдерживаемая операция XKeen")
    if was_running and get_xkeen_service_status(app_dir).get("state") != "ok":
        raise RuntimeError("XKeen не работает после операции")


def wait_for_mihomo_service(app_dir, attempts=10, expected_version=None):
    for attempt in range(attempts):
        service = get_mihomo_service_status(app_dir)
        if service.get("state") == "ok" and (not expected_version or
                component_version_key(service.get("detail")) == component_version_key(expected_version)):
            return True
        if attempt + 1 < attempts:
            time.sleep(1)
    return False


def run_mihomo_maintenance_action(app_dir, action):
    if not find_mihomo_binary(app_dir):
        raise RuntimeError("Mihomo не найден")
    payload = {"path": "", "payload": ""}
    if action == "restart":
        update_component_action_state(phase="restart", message="Перезапускаем ядро Mihomo")
        mihomo_api_request(app_dir, "/restart", method="POST", payload=payload, timeout=30)
        if not wait_for_mihomo_service(app_dir):
            raise RuntimeError("Mihomo не запустился после перезапуска")
        return
    if action == "geo-update":
        update_component_action_state(phase="geo-update", message="Обновляем GEO-базы Mihomo")
        try:
            mihomo_api_request(app_dir, "/upgrade/geo", method="POST", payload=payload, timeout=180)
        except urllib.error.HTTPError as error:
            status = error.code
            error.close()
            if status != HTTPStatus.NOT_FOUND:
                raise
            mihomo_api_request(app_dir, "/configs/geo", method="POST", payload=payload, timeout=180)
        if get_mihomo_service_status(app_dir).get("state") != "ok":
            raise RuntimeError("Mihomo не отвечает после обновления GEO-баз")
        return
    raise RuntimeError("Неподдерживаемая операция Mihomo")


def restore_mihomo_binary(app_dir, xkeen_binary, binary_path, backup_path, was_running, previous_version=None):
    update_component_action_state(phase="rollback", message="Восстанавливаем предыдущую версию Mihomo")
    require_component_command([xkeen_binary, "-stop"], "Не удалось остановить ядро перед откатом", timeout=180)
    replacement = Path(f"{binary_path}.mihui-restore")
    try:
        shutil.copy2(backup_path, replacement)
        if not filecmp.cmp(backup_path, replacement, shallow=False):
            raise RuntimeError("Копия прежнего ядра повреждена")
        with replacement.open("rb+") as stream:
            os.fsync(stream.fileno())
        os.replace(replacement, binary_path)
    finally:
        replacement.unlink(missing_ok=True)
    if was_running:
        require_component_command([xkeen_binary, "-start"], "Не удалось запустить прежнее ядро", timeout=180)
        if not wait_for_mihomo_service(app_dir, expected_version=previous_version):
            raise RuntimeError("Прежнее ядро не отвечает или его версия не совпадает после восстановления")


def download_prizrak_binary(binary_path, target, directory, app_dir=None):
    with binary_path.open("rb") as source:
        header = source.read(20)
    if len(header) < 20 or header[:4] != b"\x7fELF" or header[4] not in {1, 2} or header[5] not in {1, 2}:
        raise RuntimeError("Не удалось определить архитектуру установленного ядра")
    machine = int.from_bytes(header[18:20], "little" if header[5] == 1 else "big")
    architecture = {3: "386", 62: "amd64-v1", 183: "arm64"}.get(machine)
    if machine == 8:
        architecture = "mips" + ("64" if header[4] == 2 else "") + ("le" if header[5] == 1 else "")
        if header[4] == 1:
            architecture += "-softfloat"
    elif machine == 40:
        cpu = os.uname().machine.lower()
        architecture = "armv7" if cpu.startswith("armv7") else "armv6" if cpu.startswith("armv6") else "armv5"
    if not architecture:
        raise RuntimeError("Архитектура установленного ядра не поддерживается для Prizrak-Core")
    name = f"prizrak-core-linux-{architecture}-{target}.gz"
    release = json.loads(fetch_github_metadata(app_dir,
        f"https://api.github.com/repos/{PRIZRAK_GITHUB_REPO}/releases/tags/{urllib.parse.quote(target, safe='')}",
        4 * 1024 * 1024).decode("utf-8"))
    asset = next((item for item in release.get("assets", []) if item.get("name") == name), None)
    if not asset or release.get("draft") or release.get("prerelease"):
        raise RuntimeError(f"В релизе Prizrak-Core отсутствует сборка {architecture}")
    archive = directory / "prizrak.gz"
    update_component_action_state(phase="download", message=f"Скачиваем Prizrak-Core {target}")
    command = ["curl", "--fail", "--silent", "--show-error", "--location", "--proto", "=https",
         "--proto-redir", "=https", "--connect-timeout", "15", "--max-time", "180",
         "--max-filesize", str(64 * 1024 * 1024), "--output", str(archive),
         f"https://github.com/{PRIZRAK_GITHUB_REPO}/releases/download/{target}/{name}"]
    returncode, output = run_component_command(command, timeout=200)
    if returncode == 6:
        append_component_action_output("Повторяем загрузку Prizrak-Core через резервный DNS")
        returncode, output = run_component_command(
            [command[0], *COMPONENT_DNS_FALLBACK_ARGS, *command[1:]], timeout=200)
    if returncode:
        detail = strip_ansi(output).strip().splitlines()
        raise RuntimeError(detail[-1] if detail else "Не удалось скачать Prizrak-Core")
    expected_size = asset.get("size")
    actual_size = archive.stat().st_size
    if not 0 < actual_size <= 64 * 1024 * 1024:
        raise RuntimeError("Некорректный размер архива Prizrak-Core")
    if type(expected_size) is int and expected_size > 0 and actual_size != expected_size:
        raise RuntimeError("Размер загруженного архива Prizrak-Core не совпадает с GitHub")
    digest = str(asset.get("digest") or "")
    if digest.startswith("sha256:"):
        checksum = hashlib.sha256()
        with archive.open("rb") as source:
            for chunk in iter(lambda: source.read(1024 * 1024), b""):
                checksum.update(chunk)
        if checksum.hexdigest() != digest[7:]:
            raise RuntimeError("Контрольная сумма Prizrak-Core не совпадает")
    candidate = directory / "prizrak"
    with gzip.open(archive, "rb") as source, candidate.open("wb") as destination:
        size = 0
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            size += len(chunk)
            if size > 128 * 1024 * 1024:
                raise RuntimeError("Превышен допустимый размер Prizrak-Core")
            destination.write(chunk)
    candidate.chmod(binary_path.stat().st_mode | 0o111)
    return candidate


def run_mihomo_component_update(app_dir, target, core=None):
    current_core = get_mihomo_core(app_dir)
    core = core or current_core
    if core == "mihomo" and has_config_smart_groups(read_config_text(get_config_path(app_dir))):
        raise RuntimeError("Перед переходом на Mihomo переведите Smart-группы в MihUI или удалите их и сохраните конфиг")
    label = "Prizrak-Core" if core == "prizrak" else "Mihomo"
    xkeen_binary = find_xkeen_binary(app_dir)
    mihomo = read_mihomo_binary_version(app_dir)
    binary_path = Path(mihomo.get("binary") or "").resolve()
    if not xkeen_binary:
        raise RuntimeError("XKeen не найден")
    if not binary_path.is_file():
        raise RuntimeError("Mihomo не найден")

    was_running = get_mihomo_service_status(app_dir).get("state") == "ok"
    Path(app_dir).mkdir(parents=True, exist_ok=True)
    backup_dir = Path(tempfile.mkdtemp(prefix="mihui-mihomo-update-", dir=str(app_dir)))
    backup_path = backup_dir / "mihomo"
    shutil.copy2(binary_path, backup_path)

    replacement = binary_path.with_name(f".{binary_path.name}.mihui-install")
    binary_changed = False
    keep_backup = False
    try:
        update_component_action_state(phase="backup", message="Сохраняем текущую версию Mihomo")
        if core == "prizrak":
            candidate = download_prizrak_binary(binary_path, target, backup_dir, app_dir=app_dir)
            code, output = run_component_command([str(candidate), "-v"], timeout=15)
            if code or component_version_key(output) != component_version_key(target):
                raise RuntimeError("Не удалось проверить версию загруженного Prizrak-Core")
            config_path = get_config_path(app_dir)
            require_component_command(
                [str(candidate), "-t", "-d", str(config_path.parent), "-f", str(config_path)],
                "Текущая конфигурация несовместима с Prizrak-Core", timeout=60,
            )
            update_component_action_state(phase="install", message=f"Устанавливаем {label} {target}")
            shutil.copy2(candidate, replacement)
            if was_running:
                require_component_command([xkeen_binary, "-stop"], "Не удалось остановить ядро", timeout=180)
            os.replace(replacement, binary_path)
            binary_changed = True
            if was_running:
                update_component_action_state(phase="start", message=f"Запускаем {label} {target}")
                require_component_command([xkeen_binary, "-start"], "Не удалось запустить ядро", timeout=180)
        else:
            update_component_action_state(phase="install", message=f"Устанавливаем {label} {target}")
            binary_changed = True
            returncode, output = run_component_command(
                [xkeen_binary, "-um"],
                input_text=f"9\n{target}\n",
            )
            if returncode != 0:
                detail = strip_ansi(output).strip().splitlines()
                raise RuntimeError(detail[-1] if detail else "Не удалось установить Mihomo")

        update_component_action_state(phase="verify", message=f"Проверяем версию и запуск {label}")
        installed = read_mihomo_binary_version(app_dir).get("version") or ""
        if component_version_key(installed) != component_version_key(target):
            raise RuntimeError(f"Установлена неожиданная версия {label}: {installed or 'не определена'}")
        if was_running:
            service_ok = False
            for _ in range(10):
                service = get_mihomo_service_status(app_dir)
                if (service.get("state") == "ok"
                        and component_version_key(service.get("detail")) == component_version_key(target)):
                    service_ok = True
                    break
                time.sleep(1)
            if not service_ok:
                raise RuntimeError(f"{label} не запустился после обновления")
        if core != current_core:
            save_mihomo_core(app_dir, core)
    except Exception as error:
        if binary_changed:
            try:
                restore_mihomo_binary(app_dir, xkeen_binary, binary_path, backup_path, was_running, mihomo.get("version"))
            except Exception as rollback_error:
                keep_backup = True
                raise RuntimeError(f"{error}; не удалось восстановить прежнее ядро: {rollback_error}. "
                                   f"Резервная копия: {backup_path}") from error
        elif was_running and get_mihomo_service_status(app_dir).get("state") != "ok":
            run_component_command([xkeen_binary, "-start"], timeout=180)
        raise
    finally:
        replacement.unlink(missing_ok=True)
        if not keep_backup:
            shutil.rmtree(backup_dir, ignore_errors=True)


AES_SBOX = (
    0x63, 0x7C, 0x77, 0x7B, 0xF2, 0x6B, 0x6F, 0xC5, 0x30, 0x01, 0x67, 0x2B, 0xFE, 0xD7, 0xAB, 0x76,
    0xCA, 0x82, 0xC9, 0x7D, 0xFA, 0x59, 0x47, 0xF0, 0xAD, 0xD4, 0xA2, 0xAF, 0x9C, 0xA4, 0x72, 0xC0,
    0xB7, 0xFD, 0x93, 0x26, 0x36, 0x3F, 0xF7, 0xCC, 0x34, 0xA5, 0xE5, 0xF1, 0x71, 0xD8, 0x31, 0x15,
    0x04, 0xC7, 0x23, 0xC3, 0x18, 0x96, 0x05, 0x9A, 0x07, 0x12, 0x80, 0xE2, 0xEB, 0x27, 0xB2, 0x75,
    0x09, 0x83, 0x2C, 0x1A, 0x1B, 0x6E, 0x5A, 0xA0, 0x52, 0x3B, 0xD6, 0xB3, 0x29, 0xE3, 0x2F, 0x84,
    0x53, 0xD1, 0x00, 0xED, 0x20, 0xFC, 0xB1, 0x5B, 0x6A, 0xCB, 0xBE, 0x39, 0x4A, 0x4C, 0x58, 0xCF,
    0xD0, 0xEF, 0xAA, 0xFB, 0x43, 0x4D, 0x33, 0x85, 0x45, 0xF9, 0x02, 0x7F, 0x50, 0x3C, 0x9F, 0xA8,
    0x51, 0xA3, 0x40, 0x8F, 0x92, 0x9D, 0x38, 0xF5, 0xBC, 0xB6, 0xDA, 0x21, 0x10, 0xFF, 0xF3, 0xD2,
    0xCD, 0x0C, 0x13, 0xEC, 0x5F, 0x97, 0x44, 0x17, 0xC4, 0xA7, 0x7E, 0x3D, 0x64, 0x5D, 0x19, 0x73,
    0x60, 0x81, 0x4F, 0xDC, 0x22, 0x2A, 0x90, 0x88, 0x46, 0xEE, 0xB8, 0x14, 0xDE, 0x5E, 0x0B, 0xDB,
    0xE0, 0x32, 0x3A, 0x0A, 0x49, 0x06, 0x24, 0x5C, 0xC2, 0xD3, 0xAC, 0x62, 0x91, 0x95, 0xE4, 0x79,
    0xE7, 0xC8, 0x37, 0x6D, 0x8D, 0xD5, 0x4E, 0xA9, 0x6C, 0x56, 0xF4, 0xEA, 0x65, 0x7A, 0xAE, 0x08,
    0xBA, 0x78, 0x25, 0x2E, 0x1C, 0xA6, 0xB4, 0xC6, 0xE8, 0xDD, 0x74, 0x1F, 0x4B, 0xBD, 0x8B, 0x8A,
    0x70, 0x3E, 0xB5, 0x66, 0x48, 0x03, 0xF6, 0x0E, 0x61, 0x35, 0x57, 0xB9, 0x86, 0xC1, 0x1D, 0x9E,
    0xE1, 0xF8, 0x98, 0x11, 0x69, 0xD9, 0x8E, 0x94, 0x9B, 0x1E, 0x87, 0xE9, 0xCE, 0x55, 0x28, 0xDF,
    0x8C, 0xA1, 0x89, 0x0D, 0xBF, 0xE6, 0x42, 0x68, 0x41, 0x99, 0x2D, 0x0F, 0xB0, 0x54, 0xBB, 0x16,
)
AES_RCON = (0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1B, 0x36)


def aes128_expand_key(key):
    if len(key) != 16:
        raise ValueError("AES-128 key must contain 16 bytes")
    expanded = list(key)
    rcon_index = 0
    while len(expanded) < 176:
        temp = expanded[-4:]
        if len(expanded) % 16 == 0:
            temp = temp[1:] + temp[:1]
            temp = [AES_SBOX[value] for value in temp]
            temp[0] ^= AES_RCON[rcon_index]
            rcon_index += 1
        for value in temp:
            expanded.append(expanded[-16] ^ value)
    return expanded


def aes_mix_column(column):
    total = column[0] ^ column[1] ^ column[2] ^ column[3]
    return [
        column[index] ^ total ^ (((column[index] ^ column[(index + 1) % 4]) << 1)
        ^ (0x11B if (column[index] ^ column[(index + 1) % 4]) & 0x80 else 0))
        for index in range(4)
    ]


def aes128_encrypt_block(block, expanded_key):
    if len(block) != 16:
        raise ValueError("AES block must contain 16 bytes")
    state = [value ^ expanded_key[index] for index, value in enumerate(block)]
    for round_index in range(1, 11):
        state = [AES_SBOX[value] for value in state]
        state = [state[4 * ((column + row) % 4) + row] for column in range(4) for row in range(4)]
        if round_index < 10:
            mixed = []
            for column in range(4):
                mixed.extend(aes_mix_column(state[column * 4:(column + 1) * 4]))
            state = mixed
        offset = round_index * 16
        state = [value ^ expanded_key[offset + index] for index, value in enumerate(state)]
    return bytes(state)


def gcm_multiply(left, right):
    result = 0
    value = right
    for bit_index in range(128):
        if left & (1 << (127 - bit_index)):
            result ^= value
        value = (value >> 1) ^ (0xE1000000000000000000000000000000 if value & 1 else 0)
    return result


def gcm_hash(hash_key, ciphertext):
    result = 0
    for offset in range(0, len(ciphertext), 16):
        block = ciphertext[offset:offset + 16].ljust(16, b"\0")
        result = gcm_multiply(result ^ int.from_bytes(block, "big"), hash_key)
    length_block = (len(ciphertext) * 8).to_bytes(16, "big")
    return gcm_multiply(result ^ int.from_bytes(length_block, "big"), hash_key)


def decode_happ_base64(value):
    compact = re.sub(rb"\s+", b"", value if isinstance(value, bytes) else str(value or "").encode("ascii", "ignore"))
    compact += b"=" * (-len(compact) % 4)
    try:
        return base64.b64decode(compact, altchars=b"-_", validate=True)
    except (ValueError, binascii.Error):
        return None


def decrypt_happ_response_body(source_url, body, encrypt_tag):
    key_name = (urllib.parse.parse_qs(urllib.parse.urlsplit(source_url).query).get("key") or [""])[0]
    key = HAPP_AES_GCM_KEYS.get(key_name)
    if not key or not encrypt_tag:
        return body
    ciphertext = decode_happ_base64(body)
    tag = decode_happ_base64(encrypt_tag)
    if ciphertext is None or tag is None or len(tag) != 16:
        raise XrayProviderError("invalid_happ_encryption", "Источник Happ вернул некорректный зашифрованный ответ")

    expanded_key = aes128_expand_key(key)
    hash_key = int.from_bytes(aes128_encrypt_block(b"\0" * 16, expanded_key), "big")
    initial_counter = HAPP_AES_GCM_IV + b"\0\0\0\1"
    authentication = bytes(
        left ^ right
        for left, right in zip(
            aes128_encrypt_block(initial_counter, expanded_key),
            gcm_hash(hash_key, ciphertext).to_bytes(16, "big"),
        )
    )
    if not hmac.compare_digest(authentication, tag):
        raise XrayProviderError("happ_decryption_failed", "Не удалось расшифровать ответ подписки Happ")

    plaintext = bytearray()
    counter = int.from_bytes(initial_counter[-4:], "big")
    for offset in range(0, len(ciphertext), 16):
        counter = (counter + 1) & 0xFFFFFFFF
        counter_block = initial_counter[:12] + counter.to_bytes(4, "big")
        stream = aes128_encrypt_block(counter_block, expanded_key)
        plaintext.extend(left ^ right for left, right in zip(ciphertext[offset:offset + 16], stream))
    return bytes(plaintext)


def fetch_xray_provider_payload(source_url, headers=None, timeout=20, source_kind="direct"):
    source_url = str(source_url or "").strip()
    parsed = urllib.parse.urlsplit(source_url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise XrayProviderError(
            "invalid_source",
            "Источник Xray JSON должен использовать HTTP или HTTPS",
            status=HTTPStatus.BAD_REQUEST,
        )

    request_headers = dict(headers or {})
    if source_kind == "happ":
        request_headers = build_happ_fallback_headers(request_headers)
        source_url = append_hwid_query(source_url, request_headers)

    try:
        request = urllib.request.Request(source_url, headers=request_headers, method="GET")
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read(XRAY_PROVIDER_ADAPTER_MAX_BYTES + 1)
            encrypt_tag = response.headers.get("Encrypt-Tag") or ""
            final_url = response.geturl() or source_url
        if len(body) > XRAY_PROVIDER_ADAPTER_MAX_BYTES:
            raise ValueError("payload too large")
        if source_kind == "happ":
            body = decrypt_happ_response_body(final_url, body, encrypt_tag)
        return body
    except XrayProviderError:
        raise
    except ValueError:
        raise XrayProviderError(
            "payload_too_large",
            "Xray JSON превышает лимит 512 КиБ",
            status=HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
        ) from None
    except Exception:
        raise XrayProviderError(
            "source_unavailable",
            "Не удалось загрузить Xray JSON",
            status=HTTPStatus.BAD_GATEWAY,
        ) from None


def load_xray_json_document(body):
    try:
        text = body.decode("utf-8-sig", errors="strict").strip()
    except UnicodeDecodeError:
        raise XrayProviderError("invalid_json", "Источник не содержит корректный Xray JSON") from None

    candidates = [text]
    decoded = decode_base64_text(text)
    if decoded and decoded not in candidates:
        candidates.append(decoded)
    for candidate in candidates:
        if not candidate or candidate[0] not in "[{":
            continue
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            continue
    raise XrayProviderError("invalid_json", "Источник не содержит корректный Xray JSON")


def iter_xray_config_documents(value, inherited_name=""):
    if isinstance(value, list):
        for item in value:
            yield from iter_xray_config_documents(item, inherited_name)
        return
    if not isinstance(value, dict):
        return

    name = inherited_name
    for key in ("remarks", "remark", "name", "ps", "title", "tag"):
        candidate = value.get(key)
        if isinstance(candidate, str) and candidate.strip():
            name = candidate.strip()
            break

    if isinstance(value.get("outbounds"), list):
        yield value, name
        return
    if isinstance(value.get("settings"), dict) and str(value.get("protocol") or "").strip():
        yield {"outbounds": [value]}, name
        return
    for key in ("configs", "items", "nodes", "profiles", "servers", "subscriptions"):
        child = value.get(key)
        if isinstance(child, (dict, list)):
            yield from iter_xray_config_documents(child, name)


def convert_xray_json_provider(body, provider_name):
    document = load_xray_json_document(body)
    documents = list(iter_xray_config_documents(document))
    if not documents:
        raise XrayProviderError("invalid_config", "В Xray JSON не найден список outbounds")

    source_count = 0
    converted = []
    skipped = []

    def skip(code, message):
        if len(skipped) < 5:
            skipped.append({"index": source_count, "code": code, "message": message})

    for document_item, document_name in documents:
        base_name = document_name or str(provider_name or "Xray").strip() or "Xray"
        try:
            base_name.encode("utf-8", errors="strict")
        except UnicodeEncodeError:
            raise XrayProviderError("invalid_name", "Название Xray-конфигурации содержит некорректные символы") from None

        for outbound in document_item["outbounds"]:
            if not isinstance(outbound, dict):
                continue
            protocol = str(outbound.get("protocol") or "").strip().casefold()
            if protocol in {"hysteria", "hysteria2", "hy2"}:
                source_count += 1
                try:
                    node = convert_xray_hysteria2_node(outbound, protocol)
                except XrayProviderError as error:
                    skip(error.code, str(error))
                    continue
                converted.append((source_count, base_name, node))
                continue
            if protocol != "vless":
                continue

            settings = outbound.get("settings")
            vnext = settings.get("vnext") if isinstance(settings, dict) else None
            if not isinstance(vnext, list) or not vnext:
                source_count += 1
                skip("invalid_vnext", "У VLESS outbound отсутствует settings.vnext")
                continue

            for endpoint in vnext:
                users = endpoint.get("users") if isinstance(endpoint, dict) else None
                if not isinstance(users, list) or not users:
                    source_count += 1
                    skip("invalid_users", "У VLESS endpoint отсутствует список users")
                    continue

                for user in users:
                    source_count += 1
                    try:
                        node = convert_xray_vless_node(outbound, endpoint, user)
                    except XrayProviderError as error:
                        skip(error.code, str(error))
                        continue
                    converted.append((source_count, base_name, node))

    if not converted:
        message = "В Xray JSON не найдено поддерживаемых VLESS или Hysteria 2 узлов"
        raise XrayProviderError(
            "no_supported_nodes",
            message,
            source_count=source_count,
            skipped=skipped,
        )

    lines = ["proxies:"]
    for source_index, base_name, node in converted:
        name = base_name if source_count == 1 else f"{base_name} · {source_index}"
        if node["type"] == "vless":
            lines.extend(render_mihomo_vless_proxy(name, node))
        else:
            lines.extend(render_mihomo_hysteria2_proxy(name, node))
    try:
        yaml_body = ("\n".join(lines) + "\n").encode("utf-8", errors="strict")
    except UnicodeEncodeError:
        raise XrayProviderError("invalid_text", "Xray JSON содержит некорректные символы") from None

    skipped_count = max(0, source_count - len(converted))
    state = "partial" if skipped_count else "ok"
    message = (
        f"Преобразовано {len(converted)} из {source_count}; пропущено {skipped_count}"
        if skipped_count
        else f"Преобразовано узлов: {len(converted)}"
    )
    return yaml_body, {
        "mode": "xray-json",
        "state": state,
        "sourceCount": source_count,
        "convertedCount": len(converted),
        "skippedCount": skipped_count,
        "updatedAt": datetime.now().astimezone().isoformat(timespec="seconds"),
        "message": message,
        "skipped": skipped,
    }


def convert_xray_vless_node(outbound, endpoint, user):
    if not isinstance(endpoint, dict) or not isinstance(user, dict):
        raise XrayProviderError("invalid_node", "Некорректная структура VLESS узла")

    stream = outbound.get("streamSettings") or {}
    if not isinstance(stream, dict):
        raise XrayProviderError("missing_stream", "У VLESS узла отсутствует streamSettings")
    source_network = str(stream.get("network") or "tcp").casefold()
    if source_network not in {"tcp", "raw", "ws", "grpc", "xhttp", "httpupgrade"}:
        raise XrayProviderError("unsupported_network", "Неподдерживаемый транспорт VLESS")
    security = str(stream.get("security") or "none").casefold()
    if security not in {"none", "reality", "tls"}:
        raise XrayProviderError("unsupported_security", "Поддерживается security none, TLS или Reality")

    transport_options = convert_xray_vless_transport(stream, source_network)

    mux = outbound.get("mux")
    if isinstance(mux, dict):
        mux_enabled = mux.get("enabled")
        if mux_enabled is not None and mux_enabled is not False:
            raise XrayProviderError("unsupported_mux", "Mux для этого формата не поддерживается")

    address = endpoint.get("address")
    raw_port = endpoint.get("port")
    if not isinstance(address, str) or not address.strip():
        raise XrayProviderError("invalid_address", "У VLESS узла отсутствует адрес")
    try:
        port = int(raw_port)
    except (TypeError, ValueError):
        raise XrayProviderError("invalid_port", "У VLESS узла указан некорректный порт") from None
    if isinstance(raw_port, bool) or not 1 <= port <= 65535:
        raise XrayProviderError("invalid_port", "У VLESS узла указан некорректный порт")

    user_id = user.get("id")
    try:
        user_id = str(uuid.UUID(str(user_id)))
    except (ValueError, TypeError, AttributeError):
        raise XrayProviderError("invalid_uuid", "У VLESS узла указан некорректный UUID") from None

    flow = str(user.get("flow") or "").strip()
    if flow not in {"", "xtls-rprx-vision"}:
        raise XrayProviderError("unsupported_flow", "Поддерживается только flow xtls-rprx-vision")
    encryption = str(user.get("encryption") or "none").casefold()
    if encryption != "none":
        raise XrayProviderError("unsupported_encryption", "Поддерживается только encryption none")
    user_security = str(user.get("security") or "auto").casefold()
    if user_security not in {"", "auto"}:
        raise XrayProviderError("unsupported_user_security", "Неподдерживаемый параметр security у пользователя")

    common = {
        "type": "vless",
        "server": address.strip(),
        "port": port,
        "uuid": user_id,
        "flow": flow,
        "network": "ws" if source_network == "httpupgrade" else "tcp" if source_network == "raw" else source_network,
        "transportOptions": transport_options,
        "security": security,
        "servername": "",
        "fingerprint": "",
    }

    if security == "none":
        return common

    if security == "tls":
        tls = stream.get("tlsSettings")
        if not isinstance(tls, dict):
            raise XrayProviderError("missing_tls", "У VLESS/TLS узла отсутствуют tlsSettings")
        server_name = tls.get("serverName")
        fingerprint = tls.get("fingerprint")
        allow_insecure = tls.get("allowInsecure")
        alpn = tls.get("alpn")
        if server_name is not None and not isinstance(server_name, str):
            raise XrayProviderError("invalid_server_name", "В TLS указан некорректный serverName")
        if fingerprint is not None and not isinstance(fingerprint, str):
            raise XrayProviderError("invalid_fingerprint", "В TLS указан некорректный fingerprint")
        if allow_insecure is not None and not isinstance(allow_insecure, bool):
            raise XrayProviderError("invalid_insecure", "В TLS указан некорректный allowInsecure")
        if alpn is not None and (
            not isinstance(alpn, list)
            or not all(isinstance(value, str) and value for value in alpn)
        ):
            raise XrayProviderError("invalid_alpn", "В TLS указан некорректный список ALPN")
        common.update({
            "servername": str(server_name or "").strip(),
            "fingerprint": str(fingerprint or "chrome").strip(),
            "allowInsecure": allow_insecure is True,
            "alpn": list(alpn or []),
        })
        return common

    reality = stream.get("realitySettings")
    if not isinstance(reality, dict):
        raise XrayProviderError("missing_reality", "У VLESS узла отсутствуют realitySettings")
    known_reality_fields = {
        "show",
        "fingerprint",
        "serverName",
        "publicKey",
        "password",
        "shortId",
        "spiderX",
        "allowInsecure",
        "support-x25519mlkem768",
        "supportX25519MLKEM768",
        "support_x25519mlkem768",
    }
    for key, value in reality.items():
        if key not in known_reality_fields and value is not None and value != "" and value is not False:
            raise XrayProviderError("unsupported_reality_field", f"Неподдерживаемое поле Reality: {key}")

    server_name = reality.get("serverName")
    fingerprint = reality.get("fingerprint")
    public_key = reality.get("publicKey")
    password = reality.get("password")
    if not isinstance(server_name, str) or not server_name.strip():
        raise XrayProviderError("missing_server_name", "В Reality отсутствует serverName")
    if fingerprint is not None and not isinstance(fingerprint, str):
        raise XrayProviderError("invalid_fingerprint", "В Reality указан некорректный fingerprint")
    if public_key and password and public_key != password:
        raise XrayProviderError("conflicting_public_key", "В Reality заданы разные publicKey и password")
    public_key = public_key or password
    if not isinstance(public_key, str) or not public_key.strip():
        raise XrayProviderError("missing_public_key", "В Reality отсутствует publicKey")

    short_id = reality.get("shortId", "")
    if not isinstance(short_id, str) or len(short_id) > 16 or len(short_id) % 2 or not re.fullmatch(r"[0-9a-fA-F]*", short_id):
        raise XrayProviderError("invalid_short_id", "В Reality указан некорректный shortId")
    allow_insecure = reality.get("allowInsecure")
    if allow_insecure is not None and not isinstance(allow_insecure, bool):
        raise XrayProviderError("invalid_insecure", "В Reality указан некорректный allowInsecure")
    spider = reality.get("spiderX", "")
    if spider is not None and not isinstance(spider, str):
        raise XrayProviderError("invalid_spider", "В Reality указан некорректный spiderX")
    support_hybrid = first_xray_value(
        reality.get("support-x25519mlkem768"),
        reality.get("supportX25519MLKEM768"),
        reality.get("support_x25519mlkem768"),
        False,
    )

    common.update({
        "servername": server_name.strip(),
        "fingerprint": str(fingerprint or "chrome").strip(),
        "publicKey": public_key.strip(),
        "shortId": short_id,
        "allowInsecure": allow_insecure is True,
        "spiderX": str(spider or "").strip(),
        "supportHybrid": xray_boolean(support_hybrid),
    })
    return common


def convert_xray_vless_transport(stream, network):
    if network in {"tcp", "raw"}:
        settings = stream.get("rawSettings") if network == "raw" else stream.get("tcpSettings")
        if settings is None and network == "raw":
            settings = stream.get("tcpSettings")
        if settings is not None and not isinstance(settings, dict):
            raise XrayProviderError("invalid_tcp", "Некорректные TCP/raw settings")
        header = settings.get("header") if isinstance(settings, dict) else None
        if header is not None and not isinstance(header, dict):
            raise XrayProviderError("invalid_tcp", "Некорректный TCP header")
        if str((header or {}).get("type") or "none").casefold() != "none":
            raise XrayProviderError("unsupported_tcp_header", "Поддерживается только TCP header none")
        return {}

    settings_key = {
        "ws": "wsSettings",
        "grpc": "grpcSettings",
        "xhttp": "xhttpSettings",
        "httpupgrade": "httpupgradeSettings",
    }[network]
    settings = stream.get(settings_key) or {}
    if not isinstance(settings, dict):
        raise XrayProviderError("invalid_transport", f"Некорректные настройки транспорта {network}")

    if network == "ws":
        path = settings.get("path", "/")
        headers = settings.get("headers") or {}
        if not isinstance(path, str) or not isinstance(headers, dict):
            raise XrayProviderError("invalid_ws", "Некорректные WS settings")
        if not all(isinstance(key, str) and isinstance(value, (str, int, float, bool)) for key, value in headers.items()):
            raise XrayProviderError("invalid_ws", "Некорректные WS headers")
        return {"path": path or "/", "headers": {key: str(value) for key, value in headers.items()}}
    if network == "grpc":
        service_name = settings.get("serviceName", "")
        if not isinstance(service_name, str):
            raise XrayProviderError("invalid_grpc", "Некорректный gRPC serviceName")
        return {"grpc-service-name": service_name} if service_name else {}
    if network == "httpupgrade":
        path = settings.get("path", "/")
        host = settings.get("host", "")
        if not isinstance(path, str) or not isinstance(host, str):
            raise XrayProviderError("invalid_httpupgrade", "Некорректные HTTPUpgrade settings")
        result = {"path": path or "/", "v2ray-http-upgrade": True}
        if host:
            result["headers"] = {"Host": host}
        return result

    path = settings.get("path", "/")
    host = settings.get("host", "")
    mode = settings.get("mode", "")
    headers = sanitize_xray_headers(settings.get("headers"))
    if not all(isinstance(value, str) for value in (path, host, mode)) or headers is None:
        raise XrayProviderError("invalid_xhttp", "Некорректные XHTTP settings")
    result = {"path": path or "/"}
    if host:
        result["host"] = host
    if mode:
        result["mode"] = mode
    if headers:
        result["headers"] = headers
    if xray_boolean(first_xray_value(settings.get("no-grpc-header"), settings.get("noGrpcHeader"), settings.get("noGRPCHeader"), False)):
        result["no-grpc-header"] = True
    for output_key, source_keys in {
        "x-padding-bytes": ("x-padding-bytes", "xPaddingBytes"),
        "sc-max-each-post-bytes": ("sc-max-each-post-bytes", "scMaxEachPostBytes"),
    }.items():
        value = first_xray_value(*(settings.get(key) for key in source_keys))
        if value is not None:
            result[output_key] = value if isinstance(value, (bool, int, float)) else str(value)
    reuse_settings = sanitize_xray_reuse_settings(first_xray_value(settings.get("reuse-settings"), settings.get("reuseSettings")))
    if reuse_settings:
        result["reuse-settings"] = reuse_settings
    download_settings = sanitize_xray_download_settings(first_xray_value(settings.get("download-settings"), settings.get("downloadSettings")))
    if download_settings:
        result["download-settings"] = download_settings
    return result


def first_xray_value(*values):
    for value in values:
        if value not in (None, ""):
            return value
    return None


def first_xray_text(*values):
    value = first_xray_value(*values)
    return str(value).strip() if value is not None else ""


def xray_boolean(value):
    if isinstance(value, bool):
        return value
    return str(value or "").strip().casefold() in {"1", "true", "yes", "on"}


def sanitize_xray_headers(value):
    if value is None:
        return {}
    if not isinstance(value, dict):
        return None
    result = {}
    for key, raw_value in value.items():
        name = str(key or "").strip()
        if not name or raw_value in (None, ""):
            continue
        if isinstance(raw_value, list):
            items = [str(item) for item in raw_value if item not in (None, "")]
            if items:
                result[name] = items
        else:
            result[name] = raw_value if isinstance(raw_value, (bool, int, float)) else str(raw_value)
    return result


def sanitize_xray_reuse_settings(value):
    if not isinstance(value, dict):
        return {}
    result = {}
    aliases = {
        "max-concurrency": ("max-concurrency", "maxConcurrency"),
        "max-connections": ("max-connections", "maxConnections"),
        "c-max-reuse-times": ("c-max-reuse-times", "cMaxReuseTimes"),
        "h-max-request-times": ("h-max-request-times", "hMaxRequestTimes"),
        "h-max-reusable-secs": ("h-max-reusable-secs", "hMaxReusableSecs"),
    }
    for output_key, source_keys in aliases.items():
        raw_value = first_xray_value(*(value.get(key) for key in source_keys))
        if raw_value is not None:
            result[output_key] = raw_value if isinstance(raw_value, (bool, int, float)) else str(raw_value)
    return result


def sanitize_xray_download_settings(value):
    if not isinstance(value, dict):
        return {}
    result = {}
    aliases = {
        "path": ("path",),
        "host": ("host",),
        "server": ("server",),
        "port": ("port",),
        "fingerprint": ("fingerprint",),
        "servername": ("servername", "serverName"),
        "client-fingerprint": ("client-fingerprint", "clientFingerprint"),
        "certificate": ("certificate",),
        "private-key": ("private-key", "privateKey"),
        "ech-opts": ("ech-opts", "echOpts"),
        "reality-opts": ("reality-opts", "realityOpts"),
    }
    for output_key, source_keys in aliases.items():
        raw_value = first_xray_value(*(value.get(key) for key in source_keys))
        if raw_value is not None:
            result[output_key] = raw_value
    headers = sanitize_xray_headers(value.get("headers"))
    if headers:
        result["headers"] = headers
    no_grpc_header = first_xray_value(value.get("no-grpc-header"), value.get("noGrpcHeader"), value.get("noGRPCHeader"))
    if no_grpc_header is not None:
        result["no-grpc-header"] = xray_boolean(no_grpc_header)
    for output_key, source_keys in {
        "x-padding-bytes": ("x-padding-bytes", "xPaddingBytes"),
        "sc-max-each-post-bytes": ("sc-max-each-post-bytes", "scMaxEachPostBytes"),
    }.items():
        raw_value = first_xray_value(*(value.get(key) for key in source_keys))
        if raw_value is not None:
            result[output_key] = raw_value
    reuse_settings = sanitize_xray_reuse_settings(first_xray_value(value.get("reuse-settings"), value.get("reuseSettings")))
    if reuse_settings:
        result["reuse-settings"] = reuse_settings
    for output_key, source_keys in {
        "tls": ("tls",),
        "skip-cert-verify": ("skip-cert-verify", "skipCertVerify"),
    }.items():
        raw_value = first_xray_value(*(value.get(key) for key in source_keys))
        if raw_value is not None:
            result[output_key] = xray_boolean(raw_value)
    alpn = value.get("alpn")
    if isinstance(alpn, str):
        alpn = [item.strip() for item in alpn.split(",") if item.strip()]
    if isinstance(alpn, list) and alpn:
        result["alpn"] = [str(item).strip() for item in alpn if str(item or "").strip()]
    return result


def xray_finalmask_obfs(finalmask):
    if not isinstance(finalmask, dict):
        return "", ""
    masks = finalmask.get("udpmasks")
    if not isinstance(masks, list):
        masks = finalmask.get("udp")
    if not isinstance(masks, list):
        return "", ""
    for item in masks:
        if not isinstance(item, dict):
            continue
        mask_settings = item.get("settings") or {}
        if not isinstance(mask_settings, dict):
            mask_settings = {}
        obfs = first_xray_text(item.get("type"))
        password = first_xray_text(
            mask_settings.get("password"),
            mask_settings.get("obfs-password"),
            mask_settings.get("obfsPassword"),
            mask_settings.get("obfs_password"),
        )
        if obfs or password:
            return obfs, password
    return "", ""


def convert_xray_hysteria2_node(outbound, protocol):
    settings = outbound.get("settings") or {}
    stream = outbound.get("streamSettings") or {}
    if not isinstance(settings, dict) or not isinstance(stream, dict):
        raise XrayProviderError("invalid_hysteria2", "Некорректная структура Hysteria 2 узла")
    hysteria = stream.get("hysteriaSettings") or {}
    tls = stream.get("tlsSettings") or {}
    if not isinstance(hysteria, dict) or not isinstance(tls, dict):
        raise XrayProviderError("invalid_hysteria2", "Некорректные настройки Hysteria 2")

    version = first_xray_value(settings.get("version"), hysteria.get("version"))
    if protocol == "hysteria" and version not in (None, "", 2, "2"):
        raise XrayProviderError("unsupported_hysteria_version", "Поддерживается только Hysteria 2")
    server = first_xray_text(settings.get("address"), settings.get("server"), hysteria.get("address"), hysteria.get("server"))
    raw_port = first_xray_value(settings.get("port"), hysteria.get("port"))
    try:
        port = int(raw_port)
    except (TypeError, ValueError):
        raise XrayProviderError("invalid_port", "У Hysteria 2 узла указан некорректный порт") from None
    password = first_xray_text(
        hysteria.get("auth"), hysteria.get("auth_str"), hysteria.get("authStr"),
        settings.get("auth"), settings.get("password"),
    )
    if not server or not 1 <= port <= 65535 or not password:
        raise XrayProviderError("invalid_hysteria2", "У Hysteria 2 узла отсутствует адрес, порт или пароль")

    alpn_value = first_xray_value(tls.get("alpn"), hysteria.get("alpn"))
    if isinstance(alpn_value, str):
        alpn = [item.strip() for item in alpn_value.split(",") if item.strip()]
    elif isinstance(alpn_value, list) and all(isinstance(item, str) for item in alpn_value):
        alpn = [item.strip() for item in alpn_value if item.strip()]
    elif alpn_value is None:
        alpn = []
    else:
        raise XrayProviderError("invalid_alpn", "В Hysteria 2 указан некорректный список ALPN")

    finalmask = stream.get("finalmask") or {}
    quic = finalmask.get("quicParams") if isinstance(finalmask, dict) else {}
    quic = quic if isinstance(quic, dict) else {}
    obfs = first_xray_text(hysteria.get("obfs"), settings.get("obfs"), hysteria.get("obfsType"))
    obfs_password = first_xray_text(
        hysteria.get("obfs-password"), hysteria.get("obfs_password"), hysteria.get("obfsPassword"),
        settings.get("obfs-password"), settings.get("obfs_password"), settings.get("obfsPassword"),
    )
    finalmask_obfs, finalmask_password = xray_finalmask_obfs(finalmask)
    obfs = obfs or finalmask_obfs
    obfs_password = obfs_password or finalmask_password
    return {
        "type": "hysteria2",
        "server": server,
        "port": port,
        "password": password,
        "sni": first_xray_text(tls.get("serverName"), tls.get("servername"), hysteria.get("sni"), settings.get("sni")),
        "alpn": alpn or ["h3"],
        "allowInsecure": xray_boolean(first_xray_value(tls.get("allowInsecure"), settings.get("allowInsecure"), False)),
        "up": first_xray_text(hysteria.get("up"), settings.get("up"), quic.get("brutalUp"), quic.get("up")),
        "down": first_xray_text(hysteria.get("down"), settings.get("down"), quic.get("brutalDown"), quic.get("down")),
        "obfs": obfs,
        "obfsPassword": obfs_password,
    }


def render_mihomo_vless_proxy(name, node):
    quote = lambda value: json.dumps(str(value), ensure_ascii=False)
    lines = [
        f"  - name: {quote(name)}",
        "    type: vless",
        f"    server: {quote(node['server'])}",
        f"    port: {node['port']}",
        f"    uuid: {quote(node['uuid'])}",
        '    encryption: ""',
        f"    network: {node['network']}",
        "    udp: true",
        "    packet-encoding: xudp",
    ]
    if node["flow"]:
        lines.append(f"    flow: {quote(node['flow'])}")
    if node["security"] in {"tls", "reality"}:
        lines.append("    tls: true")
    if node["servername"]:
        lines.append(f"    servername: {quote(node['servername'])}")
    if node["fingerprint"]:
        lines.append(f"    client-fingerprint: {quote(node['fingerprint'])}")
    if node["security"] == "tls":
        if node["allowInsecure"]:
            lines.append("    skip-cert-verify: true")
        if node["alpn"]:
            lines.append("    alpn:")
            lines.extend(f"      - {quote(value)}" for value in node["alpn"])
    elif node["security"] == "reality":
        lines.extend(
            [
                "    reality-opts:",
                f"      public-key: {quote(node['publicKey'])}",
                f"      short-id: {quote(node['shortId'])}",
            ]
        )
        if node["supportHybrid"]:
            lines.append("      support-x25519mlkem768: true")
        if node["spiderX"]:
            lines.append(f"      spider-x: {quote(node['spiderX'])}")
        if node["allowInsecure"]:
            lines.append("    skip-cert-verify: true")
    option_key = {
        "ws": "ws-opts",
        "grpc": "grpc-opts",
        "xhttp": "xhttp-opts",
        "httpupgrade": "http-upgrade-opts",
    }.get(node["network"])
    if option_key and node["transportOptions"]:
        options = dict(node["transportOptions"])
        if node["servername"]:
            if node["network"] in {"ws", "httpupgrade"} and not options.get("headers"):
                options["headers"] = {"Host": node["servername"]}
            elif node["network"] == "xhttp" and not options.get("host"):
                options["host"] = node["servername"]
        lines.append(f"    {option_key}:")
        for key, value in options.items():
            lines.append(f"      {key}: {json.dumps(value, ensure_ascii=False)}")
    return lines


def render_mihomo_hysteria2_proxy(name, node):
    quote = lambda value: json.dumps(str(value), ensure_ascii=False)
    lines = [
        f"  - name: {quote(name)}",
        "    type: hysteria2",
        f"    server: {quote(node['server'])}",
        f"    port: {node['port']}",
        f"    password: {quote(node['password'])}",
        "    udp: true",
    ]
    if node["alpn"]:
        lines.append(f"    alpn: {json.dumps(node['alpn'], ensure_ascii=False)}")
    if node["sni"]:
        lines.append(f"    sni: {quote(node['sni'])}")
    if node["allowInsecure"]:
        lines.append("    skip-cert-verify: true")
    if node["up"]:
        lines.append(f"    up: {quote(node['up'])}")
    if node["down"]:
        lines.append(f"    down: {quote(node['down'])}")
    if node["obfs"]:
        lines.append(f"    obfs: {quote(node['obfs'])}")
    if node["obfsPassword"]:
        lines.append(f"    obfs-password: {quote(node['obfsPassword'])}")
    return lines


def fetch_provider_payload(source_url, headers=None, timeout=20, append_hwid=False, depth=0, app_dir=None):
    if depth > 3:
        raise ValueError("Превышено допустимое количество перенаправлений страницы подписки")

    source_url = str(source_url or "").strip()
    if not source_url:
        raise ValueError("Не указан параметр url со ссылкой на подписку")

    parsed = urllib.parse.urlsplit(source_url)
    if parsed.scheme == "incy":
        import_payload = extract_incy_import_payload(source_url)
        if not import_payload:
            raise ValueError("Ссылка incy://import не содержит поддерживаемого адреса подписки")
        kind, value = import_payload
        if kind == "body":
            return value, "text/yaml; charset=utf-8"
        return fetch_provider_payload(
            value,
            headers,
            timeout,
            append_hwid=append_hwid,
            depth=depth + 1,
            app_dir=app_dir,
        )

    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Адаптер подписок поддерживает только ссылки HTTP/HTTPS и incy://import")
    if not parsed.netloc:
        raise ValueError("В ссылке на подписку не указан адрес сервера")

    if append_hwid:
        source_url = append_hwid_query(source_url, headers or {})

    return fetch_http_provider_payload(
        source_url,
        headers or {},
        timeout,
        append_hwid=append_hwid,
        depth=depth,
        app_dir=app_dir,
    )


def fetch_http_provider_payload(source_url, headers, timeout, append_hwid=False, depth=0, app_dir=None):
    body, content_type = request_provider_payload_once(source_url, headers, timeout)

    landing_url = extract_landing_provider_url(body, content_type, source_url)
    if landing_url:
        return fetch_provider_payload(
            landing_url,
            headers,
            timeout,
            append_hwid=append_hwid,
            depth=depth + 1,
            app_dir=app_dir,
        )

    happ_payload = fetch_happ_landing_provider_payload(
        source_url,
        body,
        content_type,
        headers,
        timeout,
        append_hwid=append_hwid,
        depth=depth,
        app_dir=app_dir,
    )
    if happ_payload:
        return happ_payload

    return body, content_type


def request_provider_payload_once(source_url, headers, timeout, max_bytes=PROVIDER_ADAPTER_MAX_BYTES):
    request = urllib.request.Request(source_url, headers=headers or {}, method="GET")
    with urllib.request.urlopen(request, timeout=timeout) as response:
        body = response.read(max_bytes + 1)
        content_type = response.headers.get("Content-Type") or "text/yaml; charset=utf-8"

    if len(body) > max_bytes:
        raise ValueError("Размер данных подписки превышает допустимый предел")
    return body, content_type


def fetch_happ_landing_provider_payload(source_url, body, content_type, headers, timeout, append_hwid=False, depth=0, app_dir=None):
    text = body[:262144].decode("utf-8", "replace")
    if not looks_like_happ_landing_page(text, content_type):
        return None

    happ_headers = build_happ_fallback_headers(headers or {})
    happ_url = append_hwid_query(source_url, happ_headers)
    if happ_url == source_url and same_header_values(happ_headers, headers or {}):
        return None

    fallback_body, fallback_content_type = request_provider_payload_once(happ_url, happ_headers, timeout)
    landing_url = extract_landing_provider_url(fallback_body, fallback_content_type, happ_url)
    if landing_url:
        return fetch_provider_payload(
            landing_url,
            happ_headers,
            timeout,
            append_hwid=append_hwid,
            depth=depth + 1,
            app_dir=app_dir,
        )

    fallback_text = fallback_body[:262144].decode("utf-8", "replace")
    if not looks_like_landing_page(fallback_text, fallback_content_type) and (
        looks_like_provider_payload(fallback_text) or looks_like_provider_content_type(fallback_content_type)
    ):
        return fallback_body, fallback_content_type

    decoded = normalize_happ_transport_payload(fallback_body, fallback_content_type, happ_url)
    if decoded:
        kind, value = decoded
        if kind == "url":
            return fetch_provider_payload(
                value,
                happ_headers,
                timeout,
                append_hwid=append_hwid,
                depth=depth + 1,
                app_dir=app_dir,
            )
        return value, "text/yaml; charset=utf-8"

    if not looks_like_landing_page(fallback_text, fallback_content_type):
        return fallback_body, fallback_content_type
    return None


def normalize_happ_transport_result(text):
    raw = str(text or "").strip()
    if not raw:
        return None

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        data = None

    if isinstance(data, dict):
        for key in ("url", "uri", "link", "decryptedUrl", "decrypted_url", "subscription"):
            value = str(data.get(key) or "").strip()
            normalized = normalize_landing_url(value, "")
            if normalized:
                return "url", normalized
        for key in ("payload", "content", "yaml", "data", "text", "body", "result", "output", "decrypted"):
            value = data.get(key)
            if isinstance(value, str) and value.strip():
                nested = normalize_happ_transport_result(value)
                if nested:
                    return nested
                return "body", value.encode("utf-8")
    elif isinstance(data, str) and data.strip():
        nested = normalize_happ_transport_result(data)
        if nested:
            return nested

    result_block = extract_happ_transport_result_block(raw)
    if result_block and result_block != raw:
        nested = normalize_happ_transport_result(result_block)
        if nested:
            return nested

    lines = [line.strip() for line in raw.replace("\r", "\n").split("\n") if line.strip()]
    if len(lines) == 1:
        line = lines[0]
        normalized = normalize_landing_url(line, "")
        if normalized:
            return "url", normalized

    return None


def extract_happ_transport_result_block(text):
    lines = str(text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")
    for index, line in enumerate(lines):
        if not re.match(r"(?i)^result\s*:?\s*$", line.strip()):
            continue
        collected = []
        for candidate in lines[index + 1:]:
            if not candidate.strip():
                if collected:
                    break
                continue
            if collected and not candidate.startswith((" ", "\t")):
                break
            collected.append(candidate.strip())
        if collected:
            return "\n".join(collected).strip()
    return ""


def append_hwid_query(source_url, headers):
    hwid = find_header_value(headers, "x-hwid")
    if not hwid:
        return source_url

    parts = urllib.parse.urlsplit(source_url)
    query = urllib.parse.parse_qs(parts.query, keep_blank_values=True)
    if "hwid" in query:
        return source_url

    query["hwid"] = [hwid]
    return urllib.parse.urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urllib.parse.urlencode(query, doseq=True), parts.fragment)
    )


def build_happ_fallback_headers(headers):
    result = dict(headers or {})
    user_agent = find_header_value(result, "User-Agent")
    if not user_agent.lower().startswith("happ/"):
        set_header_value(result, "User-Agent", DEFAULT_HAPP_FALLBACK_USER_AGENT)
    return result


def find_header_value(headers, name):
    expected = name.lower()
    for header_name, value in headers.items():
        if header_name.lower() == expected:
            return str(value or "")
    return ""


def set_header_value(headers, name, value):
    expected = name.lower()
    for header_name in list(headers.keys()):
        if header_name.lower() == expected:
            headers[header_name] = value
            return
    headers[name] = value


def same_header_values(left, right):
    return normalize_header_map(left) == normalize_header_map(right)


def normalize_header_map(headers):
    return {str(name).lower(): str(value or "") for name, value in (headers or {}).items()}


def extract_incy_import_payload(source_url):
    parsed = urllib.parse.urlsplit(source_url)
    supported_keys = {"url", "uri", "target", "link", "import", "sub", "subscription"}
    for key, value in urllib.parse.parse_qsl(parsed.query, keep_blank_values=True):
        if str(key or "").casefold() not in supported_keys:
            continue
        result = normalize_happ_transport_text(value, "")
        if result:
            return result

    return normalize_happ_transport_text(urllib.parse.unquote(parsed.path.lstrip("/")), "")


def extract_incy_import_url(source_url):
    payload = extract_incy_import_payload(source_url)
    if payload and payload[0] == "url":
        return payload[1]
    return ""


def normalize_happ_transport_payload(body, content_type, base_url):
    text = body.decode("utf-8", "replace").strip()
    if not text:
        return None
    return normalize_happ_transport_text(text, base_url)


def normalize_happ_transport_text(text, base_url):
    for candidate in build_happ_transport_candidates(text):
        parsed = normalize_happ_transport_result(candidate)
        if parsed:
            return parsed

        url = normalize_landing_url(candidate, base_url)
        if url:
            return "url", url

        if looks_like_provider_payload(candidate):
            return "body", (candidate.rstrip() + "\n").encode("utf-8")
    return None


def build_happ_transport_candidates(text):
    candidates = []
    seen = set()

    def add(value):
        candidate = str(value or "").strip()
        if candidate and candidate not in seen:
            seen.add(candidate)
            candidates.append(candidate)

    add(text)
    unquoted = urllib.parse.unquote_plus(str(text or "").strip())
    add(unquoted)
    add(urllib.parse.unquote_plus(unquoted))
    for candidate in list(candidates):
        decoded = decode_base64_text(candidate)
        if decoded:
            add(decoded)
            add(urllib.parse.unquote_plus(decoded))
    return candidates


def decode_base64_text(text):
    compact = re.sub(r"\s+", "", str(text or ""))
    if len(compact) < 8 or not re.fullmatch(r"[A-Za-z0-9_\-+/=]+", compact):
        return ""
    padded = compact + ("=" * (-len(compact) % 4))
    try:
        data = base64.urlsafe_b64decode(padded.encode("ascii"))
    except Exception:
        return ""
    if not data:
        return ""
    decoded = data.decode("utf-8", "replace").strip()
    if "\ufffd" in decoded:
        return ""
    return decoded


def looks_like_provider_payload(text):
    sample = str(text or "").lstrip()
    return bool(
        re.match(r"(?is)^(proxies|proxy-providers|payload|mixed-port|port|rules)\s*:", sample)
        or sample.startswith("{")
        or sample.startswith("[")
    )


def looks_like_provider_content_type(content_type):
    lower_type = str(content_type or "").lower()
    return "yaml" in lower_type or "json" in lower_type


def extract_landing_provider_url(body, content_type, base_url):
    text = body[:262144].decode("utf-8", "replace")
    if not looks_like_landing_page(text, content_type):
        return ""

    unescaped = html.unescape(text)
    patterns = [
        r"(?:href|data-url|data-href|url)\s*=\s*['\"]([^'\"]+)['\"]",
        r"(happ\\*:(?:\\?/){2}crypt[0-9]*/[^\s'\"<>]+|incy://import[^\s'\"<>]+)",
    ]
    for pattern in patterns:
        for match in re.finditer(pattern, unescaped, flags=re.IGNORECASE):
            candidate = normalize_landing_url(match.group(1), base_url)
            if candidate:
                return candidate
    return ""


def looks_like_landing_page(text, content_type):
    lower_type = str(content_type or "").lower()
    sample = text.lstrip().lower()
    return (
        "html" in lower_type
        or sample.startswith("<!doctype")
        or sample.startswith("<html")
        or bool(re.search(r"happ\\*:(?:\\?/){2}crypt[0-9]*/", sample, flags=re.IGNORECASE))
        or "incy://import" in sample
    )


def looks_like_happ_landing_page(text, content_type):
    if not looks_like_landing_page(text, content_type):
        return False
    sample = str(text or "").lower()
    return (
        "happ" in sample
        or "incy://import" in sample
        or bool(re.search(r"happ\\*:(?:\\?/){2}crypt[0-9]*/", sample, flags=re.IGNORECASE))
    )


def normalize_landing_url(value, base_url):
    candidate = html.unescape(str(value or "").strip())
    for _ in range(2):
        decoded = urllib.parse.unquote(candidate)
        if decoded == candidate:
            break
        candidate = decoded
    if not candidate:
        return ""
    happ_url = normalize_happ_crypt_url(candidate)
    if happ_url:
        return happ_url
    if re.match(r"^(https?|incy)://", candidate, flags=re.IGNORECASE):
        return candidate
    if base_url and candidate.startswith(("/", "./", "../")):
        return urllib.parse.urljoin(base_url, candidate)
    return ""


def is_happ_crypt_url(value):
    return bool(normalize_happ_crypt_url(value))


def normalize_happ_crypt_url(value):
    candidate = re.sub(
        r"(?i)^happ\\*:(?:\\?/){2}",
        "happ://",
        str(value or "").strip(),
        count=1,
    )
    return candidate if re.match(r"(?i)^happ://crypt[0-9]*/", candidate) else ""


def build_provider_request_headers(incoming_headers):
    headers = {}
    for name, value in incoming_headers.items():
        lower_name = name.lower()
        if lower_name in PROVIDER_ADAPTER_BLOCKED_HEADERS or lower_name.startswith("proxy-"):
            continue
        headers[name] = value
    return headers


def is_loopback_address(value):
    host = str(value or "").strip().lower()
    return host in {"127.0.0.1", "::1", "localhost"} or host.startswith("127.")


def record_xray_provider_adapter_status(provider_name, status):
    key = normalize_provider_name(provider_name)
    if not key:
        return
    item = dict(status or {})
    item["providerName"] = str(provider_name).strip()
    with xray_provider_adapter_status_lock:
        xray_provider_adapter_statuses.pop(key, None)
        xray_provider_adapter_statuses[key] = item
        while len(xray_provider_adapter_statuses) > XRAY_PROVIDER_ADAPTER_STATUS_LIMIT:
            xray_provider_adapter_statuses.pop(next(iter(xray_provider_adapter_statuses)))


def record_xray_provider_adapter_error(provider_name, code, message, source_count=0, skipped=None):
    skipped = list(skipped or [])[:5]
    record_xray_provider_adapter_status(
        provider_name,
        {
            "mode": "xray-json",
            "state": "error",
            "sourceCount": source_count,
            "convertedCount": 0,
            "skippedCount": max(source_count, len(skipped)),
            "updatedAt": datetime.now().astimezone().isoformat(timespec="seconds"),
            "message": str(message),
            "code": str(code),
            "skipped": skipped,
        },
    )


def get_xray_provider_adapter_status(provider_name):
    key = normalize_provider_name(provider_name)
    with xray_provider_adapter_status_lock:
        item = xray_provider_adapter_statuses.get(key)
        result = dict(item) if item else None
    if result:
        result.pop("providerName", None)
    return result


def snapshot_xray_provider_adapter_statuses():
    with xray_provider_adapter_status_lock:
        return [dict(item) for item in xray_provider_adapter_statuses.values()]


RULE_SET_MAX_BYTES = 16 * 1024 * 1024
RULE_SET_MAX_ENTRIES = 100000
rule_set_conversion_lock = threading.Lock()
RULE_SET_MRS_WRAPPER = """import errno,mmap,os,resource,sys
resource.setrlimit(resource.RLIMIT_DATA,(134217728,134217728))
try:
    probe=mmap.mmap(-1,134217729,flags=mmap.MAP_PRIVATE|mmap.MAP_ANONYMOUS,prot=mmap.PROT_READ|mmap.PROT_WRITE)
except OSError as error:
    if error.errno != errno.ENOMEM: raise
else:
    probe.close()
    sys.exit(125)
os.execv(sys.argv[1],sys.argv[1:])
"""


def rule_set_yaml_parts(value, separator=","):
    """Split only outside quotes/flow collections; reject unsupported YAML."""
    parts, start, depth, quote, escaped = [], 0, 0, "", False
    for index, char in enumerate(value):
        if quote:
            if char == quote and not escaped:
                quote = ""
            escaped = char == "\\" and quote == '"' and not escaped
        elif char in "\"'":
            quote = char
        elif char in "[{":
            depth += 1
        elif char in "]}":
            depth -= 1
            if depth < 0:
                raise ValueError("Не удалось разобрать YAML набора правил")
        elif depth == 0 and char == separator:
            if separator == "#" and index and not value[index - 1].isspace():
                continue
            parts.append(value[start:index].strip())
            if separator == "," and len(parts) > RULE_SET_MAX_ENTRIES:
                raise ValueError("YAML набора правил превышает лимит просмотра")
            start = index + 1
            if separator in {":", "#"}:
                parts.append(value[start:].strip())
                return parts
    if quote or depth:
        raise ValueError("Для просмотра используйте обычный YAML без многострочных flow-коллекций")
    parts.append(value[start:].strip())
    if separator == "," and len(parts) > RULE_SET_MAX_ENTRIES:
        raise ValueError("YAML набора правил превышает лимит просмотра")
    return parts


def rule_set_yaml_unwrap_anchor(value):
    match = re.match(r"^&[A-Za-z0-9_.@-]+(?:\s+(.*))?$", value.strip())
    return (match.group(1) or "").strip() if match else value.strip()


def rule_set_yaml_merge(mapping, inherited):
    if inherited is None:
        return mapping
    sources = inherited if isinstance(inherited, list) else [inherited]
    if len(sources) > 128 or any(not isinstance(source, dict) for source in sources):
        raise ValueError("YAML-шаблон набора правил должен быть словарём или списком словарей")
    merged = {}
    for source in sources:
        for key, value in source.items():
            merged.setdefault(key, value)
        if len(merged) > RULE_SET_MAX_ENTRIES:
            raise ValueError("YAML набора правил превышает лимит просмотра")
    merged.update(mapping)
    return merged


def rule_set_yaml_value(value, depth=0, resolve_alias=None):
    if depth > 16:
        raise ValueError("Слишком глубокая вложенность YAML набора правил")
    value = rule_set_yaml_unwrap_anchor(value)
    if not value:
        return ""
    if value.startswith("*"):
        if not resolve_alias or not re.fullmatch(r"\*[A-Za-z0-9_.@-]+", value):
            raise ValueError("Не найден YAML-шаблон набора правил")
        return resolve_alias(value[1:], depth + 1)
    if value.startswith(("&", "!", "|", ">")):
        raise ValueError("Просмотр YAML с тегами или многострочными значениями пока недоступен")
    if value.startswith('"'):
        try:
            return json.loads(value)
        except ValueError:
            raise ValueError("Не удалось разобрать строку YAML набора правил") from None
    if value.startswith("'"):
        if not value.endswith("'") or len(value) < 2:
            raise ValueError("Не удалось разобрать строку YAML набора правил")
        return value[1:-1].replace("''", "'")
    if value.startswith("[") and value.endswith("]"):
        return [rule_set_yaml_value(part, depth + 1, resolve_alias) for part in rule_set_yaml_parts(value[1:-1]) if part]
    if value.startswith("{") and value.endswith("}"):
        result, inherited, has_merge = {}, None, False
        for part in rule_set_yaml_parts(value[1:-1]):
            if not part:
                continue
            pair = rule_set_yaml_parts(part, ":")
            if len(pair) != 2:
                raise ValueError("Не удалось разобрать YAML набора правил")
            key = rule_set_yaml_value(pair[0], depth + 1)
            if pair[0] == "<<":
                if has_merge:
                    raise ValueError("Повторяющийся YAML merge набора правил")
                inherited = rule_set_yaml_value(pair[1], depth + 1, resolve_alias)
                has_merge = True
                continue
            if not isinstance(key, str) or key in result:
                raise ValueError("Не удалось разобрать YAML набора правил")
            result[key] = rule_set_yaml_value(pair[1], depth + 1, resolve_alias)
        return rule_set_yaml_merge(result, inherited)
    return value


def rule_set_yaml_lines(text, max_lines=None):
    lines = []
    for line in io.StringIO(text):
        line = line.rstrip("\r\n")
        quote, escaped, cleaned = "", False, line
        for index, char in enumerate(line):
            if quote:
                if char == quote and not escaped:
                    quote = ""
                escaped = char == "\\" and quote == '"' and not escaped
            elif char in "\"'":
                quote = char
            elif char == "#" and (not index or line[index - 1].isspace()):
                cleaned = line[:index]
                break
        if cleaned.strip() and cleaned.strip() not in {"---", "..."}:
            if max_lines is not None and len(lines) >= max_lines:
                raise ValueError("YAML набора правил превышает лимит просмотра")
            lines.append((len(line) - len(line.lstrip(" ")), cleaned.strip()))
    return lines


def rule_set_yaml_mapping(lines, depth=0, resolve_alias=None):
    if depth > 16:
        raise ValueError("Слишком глубокая вложенность YAML набора правил")
    result, inherited, has_merge = {}, None, False
    if not lines:
        return result
    indent = lines[0][0]
    consumed_until = 0
    for index, (level, line) in enumerate(lines):
        if index < consumed_until or level != indent:
            continue
        pair = rule_set_yaml_parts(line, ":")
        if len(pair) != 2:
            raise ValueError("Не удалось разобрать описание набора правил")
        key = rule_set_yaml_value(pair[0])
        if pair[0] == "<<":
            if has_merge:
                raise ValueError("Повторяющийся YAML merge набора правил")
            inherited = rule_set_yaml_value(pair[1], depth + 1, resolve_alias)
            has_merge = True
            continue
        if not isinstance(key, str) or key in result:
            raise ValueError("Повторяющиеся ключи набора правил не поддерживаются")
        value = rule_set_yaml_unwrap_anchor(pair[1])
        if value:
            result[key] = rule_set_yaml_value(value, depth + 1, resolve_alias)
            continue
        end = index + 1
        while end < len(lines) and (lines[end][0] > indent or (lines[end][0] == indent and lines[end][1].startswith("- "))):
            end += 1
        consumed_until = end
        children = lines[index + 1:end]
        if children and children[0][1].startswith("- "):
            child_indent = children[0][0]
            if any(child_level != child_indent or not child.startswith("- ") for child_level, child in children):
                raise ValueError("В payload набора правил ожидается список строк")
            result[key] = [rule_set_yaml_value(child[2:], depth + 1, resolve_alias) for _, child in children]
        else:
            result[key] = rule_set_yaml_mapping(children, depth + 1, resolve_alias)
    return rule_set_yaml_merge(result, inherited)


def rule_set_yaml_anchor_resolver(text):
    lines = [(len(line) - len(line.lstrip(" ")), line.rstrip("\r\n")) for line in io.StringIO(text)]
    definitions, cache, active = {}, {}, set()
    scalar_indent, continued_quote = None, ""

    def closes_quote(value, quote):
        index = 0
        while index < len(value):
            if quote == '"' and value[index] == "\\":
                index += 2
                continue
            if value[index] == quote:
                if quote == "'" and value[index:index + 2] == "''":
                    index += 2
                    continue
                return True
            index += 1
        return False

    for index, (indent, raw_line) in enumerate(lines):
        if scalar_indent is not None:
            if not raw_line.strip() or raw_line.lstrip().startswith("#") or indent > scalar_indent:
                continue
            scalar_indent = None
        if continued_quote:
            if closes_quote(raw_line, continued_quote):
                continued_quote = ""
            continue
        cleaned = rule_set_yaml_lines(raw_line)
        if not cleaned:
            continue
        line = cleaned[0][1]
        try:
            pair = rule_set_yaml_parts(line, ":")
        except ValueError:
            continue
        if len(pair) != 2:
            continue
        value = pair[1]
        scalar_value = rule_set_yaml_unwrap_anchor(value)
        if re.match(r"^[|>][0-9+-]*(?:\s|$)", scalar_value):
            scalar_indent = indent
            continue
        if scalar_value.startswith(("'", '"')) and not closes_quote(scalar_value[1:], scalar_value[0]):
            continued_quote = scalar_value[0]
            continue
        match = re.match(r"^&([A-Za-z0-9_.@-]+)(?:\s+(.*))?$", value)
        if match:
            definitions.setdefault(match.group(1), []).append((index, match.group(2) or ""))
    accesses = 0

    def resolve(name, depth):
        nonlocal accesses
        accesses += 1
        if accesses > 128 or depth > 16:
            raise ValueError("Слишком много вложенных YAML-шаблонов набора правил")
        if name in active:
            raise ValueError("Обнаружен цикл YAML-шаблонов набора правил")
        if name not in definitions:
            raise ValueError("Не найден YAML-шаблон набора правил")
        if len(definitions[name]) != 1:
            raise ValueError("Имя YAML-шаблона набора правил объявлено несколько раз")
        if name not in cache:
            active.add(name)
            try:
                index, value = definitions[name][0]
                end = index + 1
                while end < len(lines) and (not lines[end][1].strip() or lines[end][1].lstrip().startswith("#") or lines[end][0] > lines[index][0]):
                    end += 1
                cache[name] = (rule_set_yaml_value(value, depth, resolve) if value
                               else rule_set_yaml_mapping(rule_set_yaml_lines("\n".join(line for _, line in lines[index + 1:end])), depth, resolve))
            finally:
                active.remove(name)
        return cache[name]

    return resolve


def rule_set_provider_spec(lines, name, resolve_alias=None):
    for index, (indent, line) in enumerate(lines):
        match = re.match(r"^rule-providers\s*:(.*)$", line)
        if indent != 0 or not match:
            continue
        value = match.group(1).strip()
        end = index + 1
        while end < len(lines) and lines[end][0] > indent:
            end += 1
        if value:
            providers = rule_set_yaml_value(value, resolve_alias=resolve_alias)
            return providers.get(name) if isinstance(providers, dict) else None
        children = lines[index + 1:end]
        if not children:
            return None
        provider_indent, found = children[0][0], None
        for child_index, (level, child) in enumerate(children):
            if level != provider_indent:
                continue
            pair = rule_set_yaml_parts(child, ":")
            if len(pair) != 2 or rule_set_yaml_value(pair[0]) != name:
                continue
            if found is not None:
                raise ValueError("Имя набора правил повторяется в конфигурации")
            child_end = child_index + 1
            while child_end < len(children) and children[child_end][0] > provider_indent:
                child_end += 1
            value = rule_set_yaml_unwrap_anchor(pair[1])
            found = (rule_set_yaml_value(value, resolve_alias=resolve_alias) if value
                     else rule_set_yaml_mapping(children[child_index + 1:child_end], resolve_alias=resolve_alias))
        return found
    return None


def rule_set_read_file(path, limit=RULE_SET_MAX_BYTES, is_config=False):
    descriptor = -1
    label = "конфигурации Mihomo" if is_config else "набора правил"
    try:
        if is_config:
            try:
                path = path.resolve()
            except RuntimeError:
                raise OSError(errno.ELOOP, "") from None
        descriptor = os.open(str(path), os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_NOFOLLOW", 0))
        info = os.fstat(descriptor)
        if not stat.S_ISREG(info.st_mode):
            raise ValueError(f"Файл {label} должен быть обычным файлом")
        if info.st_size > limit:
            raise ValueError(f"Файл {label} превышает лимит просмотра")
        with os.fdopen(descriptor, "rb") as stream:
            descriptor = -1
            data = stream.read(limit + 1)
        if len(data) > limit:
            raise ValueError(f"Файл {label} превышает лимит просмотра")
        return data
    except OSError as error:
        reason = {
            errno.ENOENT: "файл отсутствует" if is_config else "файл ещё не загружен или отсутствует",
            errno.EACCES: "недостаточно прав на чтение",
            errno.EPERM: "недостаточно прав на чтение",
            errno.ELOOP: "обнаружена символическая ссылка или цикл ссылок",
            errno.EIO: "ошибка ввода-вывода",
        }.get(error.errno, "системная ошибка чтения")
        code = errno.errorcode.get(error.errno)
        raise ValueError(f"Не удалось прочитать файл {label}: {reason}" + (f" ({code})" if code else "")) from None
    finally:
        if descriptor >= 0:
            os.close(descriptor)


def decode_rule_set_mrs(app_dir, data, behavior):
    binary = find_mihomo_binary(app_dir)
    if not binary or os.name != "posix" or not Path("/dev/stdout").exists():
        raise ValueError("Для просмотра MRS требуется установленное ядро Mihomo с convert-ruleset")
    if behavior not in {"domain", "ipcidr"}:
        raise ValueError("Просмотр MRS поддерживает только domain и ipcidr")
    if not rule_set_conversion_lock.acquire(blocking=False):
        raise ValueError("Другой MRS уже открывается; повторите попытку")
    process = None
    try:
        with tempfile.TemporaryDirectory(prefix="mihui-rules-") as directory:
            source = Path(directory) / "source.mrs"
            source.write_bytes(data)
            # Mihomo's MRS converter exports text when the input format is mrs.
            # Set the limit in a fresh process: preexec_fn is unsafe in this threaded server.
            process = subprocess.Popen(
                [sys.executable, "-c", RULE_SET_MRS_WRAPPER, binary, "convert-ruleset", behavior, "mrs", str(source), "/dev/stdout"],
                stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            )
            output, deadline = bytearray(), time.monotonic() + 12
            while True:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise ValueError("Время открытия MRS истекло")
                if not select.select([process.stdout], [], [], min(remaining, 0.1))[0]:
                    continue
                chunk = os.read(process.stdout.fileno(), 65536)
                if not chunk:
                    break
                output.extend(chunk)
                if len(output) > RULE_SET_MAX_BYTES:
                    raise ValueError("Содержимое MRS превышает лимит просмотра")
            if process.wait(timeout=max(0.01, deadline - time.monotonic())):
                raise ValueError("Mihomo не смог открыть MRS; требуется convert-ruleset с ограничением памяти 128 МиБ")
            return bytes(output)
    except (OSError, subprocess.SubprocessError):
        raise ValueError("Не удалось открыть MRS установленным ядром Mihomo") from None
    finally:
        if process is not None:
            if process.poll() is None:
                process.kill()
                process.wait()
            process.stdout.close()
        rule_set_conversion_lock.release()


def inspect_rule_provider(app_dir, name, query="", offset=0, limit=50):
    try:
        if not isinstance(name, str) or not name or len(name) > 256 or len(str(query)) > 256:
            raise ValueError("Укажите имя набора правил и поисковый текст не длиннее 256 символов")
        try:
            offset, limit = int(offset), int(limit)
        except (ValueError, TypeError):
            raise ValueError("Некорректная страница набора правил") from None
        if offset < 0 or offset > RULE_SET_MAX_ENTRIES or not 1 <= limit <= 200:
            raise ValueError("Некорректная страница набора правил")
        config_path = get_config_path(app_dir)
        text = rule_set_read_file(config_path, 2 * 1024 * 1024, is_config=True).decode("utf-8-sig")
        section = []
        for line in io.StringIO(text):
            line = line.rstrip("\r\n")
            if not section:
                if re.match(r"^rule-providers\s*:", line):
                    section.append(line)
            elif line.strip() and not line.startswith((" ", "\t", "#")):
                break
            else:
                section.append(line)
        lines = rule_set_yaml_lines("\n".join(section))
        spec = rule_set_provider_spec(lines, name, rule_set_yaml_anchor_resolver(text))
        if spec is None:
            raise ValueError("Набор правил не найден в сохранённой конфигурации роутера")
        if not isinstance(spec, dict):
            raise ValueError("Не удалось разобрать описание набора правил")
        kind, behavior, format_name = spec.get("type"), spec.get("behavior"), spec.get("format", "yaml")
        if not all(isinstance(value, str) for value in (kind, behavior, format_name)) or kind not in {"http", "file", "inline"} or behavior not in {"domain", "ipcidr", "classical"} or format_name not in {"yaml", "text", "mrs"}:
            raise ValueError("Тип, поведение или формат набора правил не поддерживается")
        if kind == "inline":
            entries = spec.get("payload", [])
        else:
            root = config_path.resolve().parent
            configured_path = spec.get("path")
            if not configured_path and kind == "http" and isinstance(spec.get("url"), str):
                configured_path = "rules/" + hashlib.md5(spec["url"].encode("utf-8")).hexdigest()
            if not isinstance(configured_path, str) or not configured_path:
                raise ValueError("В конфигурации не указан файл набора правил")
            path = (root / configured_path).resolve()
            try:
                path.relative_to(root)
            except ValueError:
                raise ValueError("Просмотр файлов за пределами каталога Mihomo запрещён") from None
            data = rule_set_read_file(path)
            if format_name == "mrs":
                data = decode_rule_set_mrs(app_dir, data, behavior)
            text = data.decode("utf-8-sig")
            if format_name in {"text", "mrs"}:
                entries = []
                for line in io.StringIO(text):
                    if line.strip() and not line.lstrip().startswith(("#", "//")):
                        entries.append(line.strip())
                        if len(entries) > RULE_SET_MAX_ENTRIES:
                            break
            else:
                payload = rule_set_yaml_mapping(rule_set_yaml_lines(text, RULE_SET_MAX_ENTRIES + 2))
                entries = payload.get("payload", payload.get("rules"))
        if not isinstance(entries, list) or any(not isinstance(entry, str) or len(entry) > 4096 for entry in entries):
            raise ValueError("В наборе правил ожидается список строк длиной до 4096 символов")
        truncated = len(entries) > RULE_SET_MAX_ENTRIES
        entries = entries[:RULE_SET_MAX_ENTRIES]
        total = len(entries)
        needle = str(query).casefold()
        matched = [entry for entry in entries if needle in entry.casefold()]
        return {"ok": True, "name": name, "behavior": behavior, "format": format_name,
                "source": "inline" if kind == "inline" else "file", "total": total, "matched": len(matched),
                "offset": offset, "limit": limit, "entries": matched[offset:offset + limit], "truncated": truncated}
    except UnicodeError:
        return {"ok": False, "message": "Не удалось прочитать набор правил как UTF-8 текст"}
    except (ValueError, OSError) as error:
        return {"ok": False, "message": str(error) if isinstance(error, ValueError) else "Не удалось открыть набор правил"}


def get_proxy_provider_statuses(app_dir):
    try:
        data = mihomo_api_request(app_dir, "/providers/proxies")
        providers = data.get("providers", data)
        if not isinstance(providers, dict):
            providers = {}
        try:
            configured_names = get_config_proxy_provider_names(app_dir)
        except OSError:
            configured_names = set()
        normalized = []
        seen = set()
        for name, item in providers.items():
            status = normalize_provider_status(name, item)
            adapter = get_xray_provider_adapter_status(status["name"])
            if adapter:
                status["adapter"] = adapter
            normalized.append(status)
            seen.add(normalize_provider_name(status["name"]))

        for adapter in snapshot_xray_provider_adapter_statuses():
            name = str(adapter.pop("providerName", "")).strip()
            normalized_name = normalize_provider_name(name)
            if normalized_name in configured_names and normalized_name not in seen:
                normalized.append(
                    {
                        "name": name,
                        "type": "",
                        "vehicleType": "",
                        "updatedAt": "",
                        "proxyCount": None,
                        "subscriptionInfo": {},
                        "adapter": adapter,
                    }
                )
        return {
            "ok": True,
            "providers": normalized,
        }
    except Exception as error:
        return {"ok": False, "message": str(error), "providers": []}


def update_proxy_provider(app_dir, name):
    try:
        encoded_name = urllib.parse.quote(name, safe="")
        mihomo_api_request(app_dir, f"/providers/proxies/{encoded_name}", method="PUT", timeout=30)
        return {
            "ok": True,
            "message": "Обновление подписки запущено",
            "adapter": get_xray_provider_adapter_status(name),
        }
    except Exception as error:
        return {
            "ok": False,
            "message": str(error),
            "adapter": get_xray_provider_adapter_status(name),
        }


def load_proxy_groups(app_dir):
    data = mihomo_api_request(app_dir, "/proxies", timeout=5)
    proxies = data.get("proxies", data) if isinstance(data, dict) else None
    if not isinstance(proxies, dict):
        raise RuntimeError("Ядро вернуло некорректный список групп")
    return proxies


def reset_smart_proxy_group(app_dir, group, expected_fixed=None):
    path = f"/proxies/{urllib.parse.quote(group, safe='')}"
    try:
        current = mihomo_api_request(app_dir, path)
    except Exception as error:
        return {"ok": False, "unavailable": True, "message": str(error)}
    if not isinstance(current, dict) or str(current.get("type") or "").casefold() != "smart":
        return {"ok": False, "message": "Автовыбор поддерживается только в группе Smart"}
    if not isinstance(current.get("fixed"), str):
        return {"ok": False, "message": "Ядро не сообщает состояние фиксации Smart"}
    if expected_fixed is not None and current["fixed"] != expected_fixed:
        return {"ok": False, "message": "Закрепление изменилось. Обновите список групп"}
    # DELETE also clears a cached choice whose node is currently absent.
    try:
        mihomo_api_request(app_dir, path, method="DELETE")
        confirmed = mihomo_api_request(app_dir, path)
    except Exception as error:
        return {"ok": False, "uncertain": True, "message": str(error)}
    if not isinstance(confirmed, dict) or str(confirmed.get("type") or "").casefold() != "smart" or confirmed.get("fixed") != "":
        return {"ok": False, "uncertain": True, "message": "Prizrak не подтвердил автовыбор Smart"}
    return {"ok": True, "changed": bool(current["fixed"]), "group": group, "now": confirmed.get("now", ""), "fixed": ""}


def select_proxy_group(app_dir, group, name, expected_snapshot=None):
    # Serialize the final read, write and confirmation across both UI modes.
    with group_selection_lock:
        return apply_proxy_group_selection(app_dir, group, name, expected_snapshot)


def apply_proxy_group_selection(app_dir, group, name, expected_snapshot):
    encoded_group = urllib.parse.quote(group, safe="")
    path = f"/proxies/{encoded_group}"
    try:
        current = mihomo_api_request(app_dir, path)
    except Exception as error:
        return {"ok": False, "unavailable": True, "message": str(error)}

    group_type = str(current.get("type") or "").strip().casefold() if isinstance(current, dict) else ""
    if expected_snapshot is not None and (
        not isinstance(current, dict)
        or group_type != str(expected_snapshot.get("type") or "").strip().casefold()
        or current.get("now") != expected_snapshot.get("now")
        or current.get("all") != expected_snapshot.get("all")
    ):
        return {"ok": False, "drift": True, "message": "Состояние группы изменилось. Обновите список и попробуйте снова"}
    if group_type not in {"select", "selector"}:
        return {"ok": False, "message": "Группа не поддерживает ручной выбор ноды"}

    options = current.get("all") if isinstance(current, dict) else None
    if not isinstance(options, list) or name not in options:
        return {"ok": False, "message": "Нода недоступна в этой группе"}

    if str(current.get("now") or "") == name:
        return {"ok": True, "changed": False, "group": group, "now": name}

    try:
        mihomo_api_request(app_dir, path, method="PUT", payload={"name": name})
    except urllib.error.HTTPError as error:
        return {"ok": False, "message": str(error)}
    except Exception as error:
        return {"ok": False, "uncertain": True, "message": str(error)}

    try:
        confirmed = mihomo_api_request(app_dir, path)
    except Exception as error:
        return {"ok": False, "uncertain": True, "message": str(error)}

    confirmed_name = str(confirmed.get("now") or "") if isinstance(confirmed, dict) else ""
    if confirmed_name != name or (expected_snapshot is not None and (
        str(confirmed.get("type") or "").casefold() != group_type or confirmed.get("all") != expected_snapshot["all"]
    )):
        return {"ok": False, "uncertain": True, "message": "Mihomo не подтвердил выбор ноды"}
    return {"ok": True, "changed": True, "group": group, "now": confirmed_name}


def get_current_nodes(app_dir):
    try:
        data = mihomo_api_request(app_dir, "/providers/proxies")
        providers = data.get("providers", data)
        if not isinstance(providers, dict):
            providers = {}
        configured_names = get_config_proxy_provider_names(app_dir)
        groups = []
        groups_error = ""
        try:
            proxies_data = mihomo_api_request(app_dir, "/proxies")
            proxies = proxies_data.get("proxies", proxies_data)
            groups = normalize_current_group_selections(proxies)
        except Exception as error:
            groups_error = str(error)

        nodes = []
        provider_items = []
        for provider_name, item in providers.items():
            if not isinstance(item, dict):
                continue
            if configured_names and not is_config_proxy_provider(configured_names, provider_name, item):
                continue
            proxies = item.get("proxies")
            if not isinstance(proxies, list):
                proxies = []
            provider_items.append({"name": item.get("name") or provider_name, "nodeCount": len(proxies)})
            for proxy in proxies:
                nodes.append(normalize_current_node(item.get("name") or provider_name, proxy))

        return {"ok": True, "nodes": nodes, "providers": provider_items, "groups": groups, "groupsError": groups_error}
    except Exception as error:
        return {"ok": False, "message": str(error), "nodes": [], "providers": [], "groups": [], "groupsError": ""}


def get_runtime_groups(app_dir):
    try:
        proxies = load_proxy_groups(app_dir)
        groups = [item for item in normalize_current_group_selections(proxies)
                  if item["type"].casefold() in {"smart", "selector", "select"}]
        for group in groups:
            if group["type"].casefold() == "smart":
                group["canReplace"] = "fixed" in group and len({name for name in group["all"] if simple_server_candidate(name, proxies)}) > 1
            else:
                group["canReplace"] = bool(group["now"]) and any(
                    name != group["now"] and simple_server_candidate(name, proxies) for name in group["all"])
        return {"ok": True, "groups": groups}
    except Exception:
        return {"ok": False, "groups": [], "message": "Не удалось загрузить группы. Проверьте подключение и попробуйте снова"}


def load_group_connections(app_dir):
    data = mihomo_api_request(app_dir, "/connections", timeout=5)
    connections = data.get("connections") if isinstance(data, dict) else None
    if not isinstance(connections, list):
        raise RuntimeError("Не удалось получить текущие подключения")
    return connections


def smart_group_routes(group, proxies, connections):
    routes = {}
    for connection in connections:
        if not isinstance(connection, dict):
            continue
        chains = connection.get("chains")
        metadata = connection.get("metadata")
        if not isinstance(chains, list) or group not in chains or not isinstance(metadata, dict):
            continue
        # A shared complaint flag would affect every Smart callback in a nested chain.
        smart_groups = [name for name in chains if isinstance(proxies.get(name), dict)
                        and str(proxies[name].get("type") or "").casefold() == "smart"]
        if smart_groups != [group]:
            raise ValueError("В этой группе смена сервера пока недоступна из-за вложенных групп")
        if metadata.get("smartBlock") != "normal":
            continue
        position = chains.index(group)
        if not position or not isinstance(connection.get("id"), str):
            continue
        node = chains[position - 1]
        if node not in proxies[group].get("all", []) or not simple_server_candidate(node, proxies):
            continue
        target = str(metadata.get("smartTarget") or "")
        destination = str(metadata.get("wildcardTarget") or metadata.get("host") or metadata.get("destinationIP") or "")
        if not target or not destination or not connection["id"]:
            continue
        routes.setdefault((destination, target, node, metadata.get("network")), connection["id"])
    return routes


def replace_smart_group(app_dir, group, proxies, fixed=None):
    current = proxies[group]
    if not isinstance(current.get("fixed"), str):
        return {"ok": False, "message": "В этой группе смена сервера пока недоступна"}
    routes = smart_group_routes(group, proxies, load_group_connections(app_dir))
    if not routes:
        return {"ok": False, "message": "Нет активных подключений. Откройте сервис и повторите смену сервера"}
    if fixed is not None and fixed != current["fixed"]:
        return {"ok": False, "message": "Закрепление изменилось. Проверьте группу ещё раз"}
    if len({name for name in current.get("all", []) if simple_server_candidate(name, proxies)}) < 2:
        return {"ok": False, "message": "В группе нет другого сервера для замены"}
    if current["fixed"]:
        if fixed != current["fixed"]:
            return {"ok": False, "message": "Для смены сервера подтвердите снятие закрепления"}
        reset = reset_smart_proxy_group(app_dir, group, expected_fixed=fixed)
        if not reset["ok"]:
            return {"ok": False, "uncertain": bool(reset.get("uncertain")), "unavailable": bool(reset.get("unavailable")),
                    "message": "Не удалось подготовить смену сервера. Попробуйте снова"}
    result = request_smart_routes(app_dir, group, routes)
    if fixed:
        result["pinCleared"] = True
        result["message"] = "Закрепление снято. " + result["message"]
    return result


def request_smart_routes(app_dir, group, routes):
    accepted = 0
    remaining = None
    for route in routes:
        try:
            live_proxies = load_proxy_groups(app_dir)
            live_group = live_proxies.get(group)
            if not isinstance(live_group, dict) or str(live_group.get("type") or "").casefold() != "smart" or live_group.get("fixed") != "":
                return {"ok": False, "uncertain": bool(accepted), "message": "Состояние группы изменилось. Попробуйте снова"}
            if remaining is None:
                remaining = load_group_connections(app_dir)
            live_routes = smart_group_routes(group, live_proxies, remaining)
        except Exception:
            return {"ok": False, "uncertain": bool(accepted),
                    "message": "Не удалось подтвердить состояние группы. Попробуйте снова"}
        connection_id = live_routes.get(route)
        if not connection_id:
            continue
        try:
            mihomo_api_request(app_dir, f"/connections/smart/{urllib.parse.quote(connection_id, safe='')}", method="DELETE")
            remaining = load_group_connections(app_dir)
        except Exception:
            return {"ok": False, "uncertain": True, "message": "Не удалось подтвердить смену сервера. Проверьте работу сервиса"}
        if any(item.get("id") == connection_id and isinstance(item.get("metadata"), dict) and item["metadata"].get("smartBlock") == "normal"
               for item in remaining if isinstance(item, dict)):
            return {"ok": False, "uncertain": True, "message": "Не удалось подтвердить смену сервера. Проверьте работу сервиса"}
        accepted += 1
    if not accepted:
        return {"ok": False, "message": "Подключения уже завершились. Откройте сервис и повторите смену сервера"}
    return {"ok": True, "group": group, "changed": False, "requestAccepted": True, "routeCount": accepted,
            "message": "Запрос передан. Откройте сервис снова, чтобы ядро подобрало маршрут"}


def simple_server_candidate(name, proxies):
    if not isinstance(name, str) or not name or name.upper() in RESOURCE_MONITOR_BUILTINS:
        return False
    proxy = proxies.get(name, {})
    if not isinstance(proxy, dict) or "all" in proxy:
        return False
    kind = str(proxy.get("type") or "").strip().casefold()
    return kind not in RESOURCE_MONITOR_GROUP_TYPES and kind.replace("-", "") not in {
        "direct", "reject", "rejectdrop", "pass", "compatible", "dns",
    }


def selector_endpoints(group, current, service):
    if service:
        return RESOURCE_MONITOR_SERVICES[service]["endpoints"]
    if current.get("testUrl"):
        return [{"url": current["testUrl"], "expected": current.get("expectedStatus") or "200-299"}]
    alias = {"gpt": "ai", "chatgpt": "ai", "openai": "ai", "x": "twitter"}.get(group.casefold(), group.casefold())
    if alias in RESOURCE_MONITOR_SERVICES:
        endpoints = RESOURCE_MONITOR_SERVICES[alias]["endpoints"]
        return endpoints[:1] if alias == "ai" and group.casefold() != "ai" else endpoints
    return [{"url": "https://www.gstatic.com/generate_204", "expected": "200-299"}]


def test_selector_node(app_dir, name, endpoints):
    delays = [resource_monitor_delay(app_dir, name, endpoint, 5000) for endpoint in endpoints]
    return max(delays) if delays and all(0 < delay < 65535 for delay in delays) else None


def replace_selector_group(app_dir, group, current, proxies, undo=None):
    options = current.get("all")
    if not isinstance(options, list) or len(options) < 2 or not current.get("now"):
        return {"ok": False, "message": "В группе нет другого сервера для замены"}
    snapshot = {"type": current["type"], "now": current["now"], "all": list(options)}
    settings = load_resource_monitor_settings(app_dir)
    managed = [key for key, item in settings["services"].items()
               if settings["enabled"] and item["group"] == group and resource_monitor_mode(item) == "mihui"]
    service = managed[0] if managed else None
    key = (str(app_dir), group)
    now = time.monotonic()
    for expired in [k for k, v in group_replacements.items() if v["expires"] <= now]:
        del group_replacements[expired]
    record = group_replacements.get(key, {})
    policy = settings["services"][service] if service else None
    if record.get("snapshot") != snapshot or record.get("service") != service or record.get("policy") != policy:
        record = {}
        group_replacements.pop(key, None)
    recent = {node: until for node, until in record.get("recent", {}).items() if until > now}
    endpoints = selector_endpoints(group, current, service)
    if undo is not None:
        if not undo or undo != record.get("token"):
            return {"ok": False, "message": "Возврат недоступен. Выбор изменился или прошло 10 минут"}
        previous = record["previous"]
        if previous not in options or not simple_server_candidate(previous, proxies):
            return {"ok": False, "message": "Предыдущий сервер недоступен"}
        with resource_monitor_lock:
            if load_resource_monitor_settings(app_dir) != settings:
                return {"ok": False, "message": "Настройки изменились. Обновите список групп"}
            if service:
                runtime = load_resource_monitor_runtime(app_dir)
                item = runtime["services"][service]
                if item["lastSwitch"] != record["switch"]:
                    return {"ok": False, "message": "Мониторинг уже изменил выбор сервера"}
            result = select_proxy_group(app_dir, group, previous, expected_snapshot=snapshot)
            if result["ok"] and result["changed"] and service:
                item["quarantine"].pop(previous, None)
                item.update(currentNode=previous, state="idle", delay=None, checkedAt=None,
                            consecutiveFailures=0, consecutiveSlowChecks=0, reserve=[], reserveCheckedAt=None,
                            message="Возвращён предыдущий сервер", lastSwitch={
                                "at": int(time.time()), "from": snapshot["now"], "to": previous, "reason": "Отмена смены сервера"})
                try:
                    save_resource_monitor_runtime(app_dir, runtime)
                    append_resource_monitor_event(app_dir, service, "switch", item["message"], node=previous, previousNode=snapshot["now"])
                except OSError:
                    return {"ok": False, "uncertain": True, "message": "Проверьте состояние мониторинга"}
    else:
        result = choose_selector_server(app_dir, group, snapshot, proxies, service, endpoints, recent)
    if not result["ok"] or not result.get("changed"):
        if undo is not None:
            return {"ok": False, "uncertain": bool(result.get("uncertain")), "message": "Не удалось вернуть предыдущий сервер. Проверьте группу"}
        return result
    group_replacements.pop(key, None)
    previous = snapshot["now"]
    if undo is None:
        expires = time.monotonic() + GROUP_RETRY_SECONDS
        recent[previous] = expires
        record = {"snapshot": {**snapshot, "now": result["now"]}, "service": service, "expires": expires, "policy": policy,
                  "recent": recent, "previous": previous, "switch": result.pop("monitorSwitch", None)}
        if previous in options and simple_server_candidate(previous, proxies):
            record["token"] = result["undo"] = uuid.uuid4().hex
        group_replacements[key] = record
    try:
        if service and result["now"] not in proxies:
            probe = probe_resource_node(app_dir, service, result["now"], 5000, load_resource_monitor_proxies(app_dir))
            delay = probe["delay"] if probe["ok"] and 0 < probe["delay"] < 65535 else None
        else:
            delay = test_selector_node(app_dir, result["now"], endpoints)
    except Exception:
        delay = None
    action = "Возвращён предыдущий сервер" if undo is not None else "Сервер сменён"
    return {**result, "delay": delay, "checked": bool(delay),
            "message": action + (f". Тест пройден, {delay} мс" if delay else ". Тест не пройден, проверьте сервис")}


def choose_selector_server(app_dir, group, snapshot, proxies, service, endpoints, recent):
    if service:
        if snapshot_resource_monitor_job()["running"]:
            return {"ok": False, "message": "Смена сервера временно занята проверкой. Попробуйте немного позже"}
        previous_switch = load_resource_monitor_runtime(app_dir)["services"][service].get("lastSwitch")
        try:
            runtime = run_resource_monitor_cycle(app_dir, [service], force_switch=True, expected_group=group,
                                                 expected_snapshot=snapshot)
            confirmed = load_proxy_groups(app_dir).get(group, {})
        except ValueError:
            raise
        except Exception:
            return {"ok": False, "uncertain": True, "message": "Проверьте состояние группы"}
        now = str(confirmed.get("now") or "")
        if str(confirmed.get("type") or "").casefold() not in {"select", "selector"} or not now or confirmed.get("all") != snapshot["all"]:
            return {"ok": False, "uncertain": True, "message": "Не удалось подтвердить смену сервера. Попробуйте снова"}
        last_switch = runtime["services"][service].get("lastSwitch")
        if last_switch and last_switch != previous_switch and last_switch.get("to") == now and now != snapshot["now"]:
            return {"ok": True, "changed": True, "group": group, "now": now, "monitorSwitch": last_switch}
        if now != snapshot["now"]:
            return {"ok": False, "uncertain": True, "message": "Состояние сервера изменилось. Проверьте работу сервиса"}
        return {"ok": False, "message": "Подходящий сервер для замены не найден. Попробуйте позже"}
    names = list(dict.fromkeys(name for name in snapshot["all"]
                               if name != snapshot["now"] and simple_server_candidate(name, proxies)))
    candidates = []
    with ThreadPoolExecutor(max_workers=4) as executor:
        for retry in (False, True):
            futures = {name: executor.submit(test_selector_node, app_dir, name, endpoints)
                       for name in names if (name in recent) == retry}
            for name, future in futures.items():
                try:
                    delay = future.result()
                    if delay:
                        candidates.append((delay, name))
                except Exception:
                    pass
            if candidates:
                break
    if not candidates:
        return {"ok": False, "message": "Подходящий сервер для замены не найден. Попробуйте позже"}
    _, selected = min(candidates)
    result = select_proxy_group(app_dir, group, selected, expected_snapshot=snapshot)
    if not result["ok"]:
        if result.get("drift"):
            return result
        return {"ok": False, "uncertain": bool(result.get("uncertain")), "unavailable": bool(result.get("unavailable")),
                "message": "Не удалось подтвердить смену сервера. Попробуйте снова"}
    if not result.get("changed"):
        return {"ok": False, "message": "Состояние группы изменилось. Обновите список и попробуйте снова"}
    return result


def replace_runtime_group(app_dir, group, fixed=None, undo=None, expected=None):
    try:
        proxies = load_proxy_groups(app_dir)
        current = proxies.get(group)
        kind = str(current.get("type") or "").casefold() if isinstance(current, dict) else ""
        if kind == "smart":
            if undo is not None or expected is not None:
                return {"ok": False, "message": "Группа изменилась. Проверьте список"}
            return replace_smart_group(app_dir, group, proxies, fixed)
        if kind in {"select", "selector"}:
            if fixed is not None or (expected is not None and current.get("now") != expected):
                return {"ok": False, "message": "Выбор изменился. Проверьте группу ещё раз"}
            return replace_selector_group(app_dir, group, current, proxies, undo)
        return {"ok": False, "message": "Группа недоступна для смены сервера. Обновите список групп"}
    except ValueError as error:
        return {"ok": False, "message": str(error)}
    except Exception:
        return {"ok": False, "unavailable": True, "message": "Не удалось связаться с сервером. Попробуйте снова"}


def resource_monitor_mode(item):
    if not item.get("enabled", True) or item.get("mode") == "off":
        return "off"
    return item.get("mode", "mihui")


def get_resource_smart_support(app_dir):
    binary = find_mihomo_binary(app_dir)
    if not binary:
        return {"supported": False, "message": "Ядро не найдено"}
    try:
        stat = Path(binary).stat()
        identity = (binary, stat.st_mtime_ns, stat.st_size)
        with resource_smart_support_lock:
            if resource_smart_support_cache.get("identity") != identity:
                with tempfile.TemporaryDirectory(prefix="mihui-smart-") as directory:
                    probe_path = Path(directory) / "config.yaml"
                    probe_path.write_text("proxy-groups:\n  - name: MIHUI-SMART-CHECK\n    type: smart\n    uselightgbm: false\n    collectdata: false\n    proxies: [DIRECT]\nrules:\n  - MATCH,MIHUI-SMART-CHECK\n", encoding="utf-8")
                    check = subprocess.run([binary, "-t", "-d", directory, "-f", str(probe_path)],
                                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=15, check=False)
                supported = check.returncode == 0
                resource_smart_support_cache.update(identity=identity, result={
                    "supported": supported,
                    "message": "Поддержка Smart подтверждена" if supported else "Установленное ядро не подтвердило поддержку Smart",
                })
            return dict(resource_smart_support_cache["result"])
    except (OSError, subprocess.TimeoutExpired) as error:
        return {"supported": False, "message": str(error)}


def has_config_smart_groups(text):
    in_groups = False
    for line in text.splitlines():
        clean = strip_yaml_comment(line)
        if re.match(r"^proxy-groups\s*:", clean):
            in_groups = True
        elif re.match(r"^[\w-]+\s*:", clean):
            in_groups = False
        if in_groups and re.search(r"(?:^\s*(?:-\s*)?|[{,]\s*)['\"]?type['\"]?\s*:\s*['\"]?smart['\"]?\s*(?:[,}]|$)", clean, re.I):
            return True
    return False


def default_resource_monitor_settings():
    return {
        "enabled": False,
        "intervalSeconds": 300,
        "failureThreshold": 2,
        "latencyThresholdMs": 400,
        "proactiveSwitchEnabled": True,
        "proactiveLatencyThresholdMs": 250,
        "minimumLatencyImprovementMs": 100,
        "quarantineSeconds": 1800,
        "maxAlternatives": 3,
        "timeoutMs": 8000,
        "services": {
            key: {"enabled": True, "group": definition["group"], "sources": []}
            for key, definition in RESOURCE_MONITOR_SERVICES.items()
        },
    }


def resource_monitor_settings_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_MONITOR_SETTINGS_PATH", str(Path(app_dir) / "resource-monitor.json")))


def resource_monitor_runtime_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_MONITOR_RUNTIME_PATH", str(Path(app_dir) / "resource-monitor-runtime.json")))


def resource_monitor_log_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_MONITOR_LOG_PATH", str(Path(app_dir) / "resource-monitor.jsonl")))


def read_json_file(path, fallback):
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError, TypeError):
        return fallback
    return data if isinstance(data, dict) else fallback


def write_json_atomic(path, payload):
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    write_text_atomic(target, json.dumps(payload, ensure_ascii=False, indent=2) + "\n")


def load_resource_monitor_settings(app_dir):
    defaults = default_resource_monitor_settings()
    saved = read_json_file(resource_monitor_settings_path(app_dir), {})
    merged = dict(defaults)
    for key in (
        "enabled",
        "intervalSeconds",
        "failureThreshold",
        "latencyThresholdMs",
        "proactiveSwitchEnabled",
        "proactiveLatencyThresholdMs",
        "minimumLatencyImprovementMs",
        "quarantineSeconds",
        "maxAlternatives",
        "timeoutMs",
    ):
        if key in saved:
            merged[key] = saved[key]

    saved_services = saved.get("services")
    if isinstance(saved_services, dict):
        services = {}
        for key, service_defaults in defaults["services"].items():
            item = saved_services.get(key)
            services[key] = dict(service_defaults)
            if key in ("instagram", "twitter", "tiktok") and key not in saved_services:
                services[key]["enabled"] = False
            if isinstance(item, dict):
                if "enabled" in item:
                    services[key]["enabled"] = item["enabled"]
                if "group" in item:
                    services[key]["group"] = item["group"]
                if "sources" in item:
                    services[key]["sources"] = item["sources"]
                if "mode" in item:
                    services[key]["mode"] = item["mode"]
        merged["services"] = services

    try:
        return validate_resource_monitor_settings(merged)
    except (TypeError, ValueError):
        return defaults


def validate_resource_monitor_settings(payload):
    if not isinstance(payload, dict):
        raise TypeError("Настройки должны быть объектом")

    ranges = {
        "intervalSeconds": (60, 3600),
        "failureThreshold": (1, 5),
        "latencyThresholdMs": (100, 5000),
        "proactiveLatencyThresholdMs": (100, 4999),
        "minimumLatencyImprovementMs": (25, 2000),
        "quarantineSeconds": (60, 86400),
        "maxAlternatives": (1, 5),
        "timeoutMs": (1000, 30000),
    }
    result = {
        "enabled": bool(payload.get("enabled", False)),
        "proactiveSwitchEnabled": bool(payload.get("proactiveSwitchEnabled", True)),
    }
    for key, (minimum, maximum) in ranges.items():
        value = payload.get(key)
        if isinstance(value, bool) or not isinstance(value, int) or not minimum <= value <= maximum:
            raise ValueError(f"Значение {key} должно быть от {minimum} до {maximum}")
        result[key] = value

    if result["proactiveLatencyThresholdMs"] >= result["latencyThresholdMs"]:
        raise ValueError("Порог упреждающего переключения proactiveLatencyThresholdMs должен быть меньше latencyThresholdMs")

    services = payload.get("services")
    if not isinstance(services, dict):
        raise ValueError("Список ресурсов services должен быть объектом")
    unknown = set(services) - set(RESOURCE_MONITOR_SERVICES)
    if unknown:
        raise ValueError("Неизвестные ресурсы: " + ", ".join(sorted(unknown)))

    normalized_services = {}
    explicit_modes = any(isinstance(item, dict) and "mode" in item for item in services.values())
    for key, definition in RESOURCE_MONITOR_SERVICES.items():
        item = services.get(key)
        if not isinstance(item, dict):
            raise ValueError(f"Не указаны настройки ресурса {key}")
        group = str(item.get("group") or "").strip()
        if not group:
            raise ValueError(f"Не указана группа для ресурса {key}")
        sources = item.get("sources", [])
        if not isinstance(sources, list):
            raise ValueError(f"Группы-источники ресурса {key} должны быть списком")
        normalized_sources = []
        for source in sources:
            if not isinstance(source, str):
                raise ValueError(f"Имена групп-источников ресурса {key} должны быть строками")
            name = source.strip()
            if not name:
                raise ValueError(f"Имена групп-источников ресурса {key} не должны быть пустыми")
            if name not in normalized_sources:
                normalized_sources.append(name)
        mode = item.get("mode", "mihui")
        if mode not in {"off", "mihui", "prizrak"}:
            raise ValueError(f"Некорректный режим ресурса {key}")
        enabled = bool(item.get("enabled", True)) and mode != "off" and (explicit_modes or result["enabled"])
        normalized_services[key] = {
            "mode": mode if enabled else "off",
            "enabled": enabled,
            "group": group,
            "sources": normalized_sources,
        }
    if explicit_modes:
        result["enabled"] = any(item["enabled"] for item in normalized_services.values())
    if result["enabled"] and not any(item["enabled"] for item in normalized_services.values()):
        raise ValueError("Необходимо включить хотя бы один ресурс")
    result["services"] = normalized_services
    return result


def save_resource_monitor_settings(app_dir, settings):
    write_json_atomic(resource_monitor_settings_path(app_dir), settings)


def default_resource_monitor_runtime():
    return {
        "lastCycleAt": None,
        "services": {
            key: {
                "state": "idle",
                "currentNode": "",
                "checkedAt": None,
                "delay": None,
                "consecutiveFailures": 0,
                "consecutiveSlowChecks": 0,
                "priorityRecoveryCandidate": "",
                "priorityRecoveryChecks": 0,
                "message": "Проверка ещё не выполнялась",
                "lastSwitch": None,
                "quarantine": {},
                "reserve": [],
                "reserveCheckedAt": None,
                "historyInitialized": False,
            }
            for key in RESOURCE_MONITOR_SERVICES
        },
    }


def load_resource_monitor_runtime(app_dir):
    defaults = default_resource_monitor_runtime()
    saved = read_json_file(resource_monitor_runtime_path(app_dir), {})
    runtime = {"lastCycleAt": saved.get("lastCycleAt"), "services": {}}
    saved_services = saved.get("services")
    if not isinstance(saved_services, dict):
        saved_services = {}
    for key, service_defaults in defaults["services"].items():
        item = saved_services.get(key)
        runtime["services"][key] = dict(service_defaults)
        if isinstance(item, dict):
            for field in service_defaults:
                if field in item:
                    runtime["services"][key][field] = item[field]
        if not isinstance(runtime["services"][key].get("quarantine"), dict):
            runtime["services"][key]["quarantine"] = {}
    return runtime


def save_resource_monitor_runtime(app_dir, runtime):
    write_json_atomic(resource_monitor_runtime_path(app_dir), runtime)


def get_resource_monitor_event_timestamp(event):
    value = event.get("timestamp")
    try:
        timestamp = float(value)
    except (TypeError, ValueError):
        try:
            timestamp = datetime.fromisoformat(str(event.get("at") or "")).timestamp()
        except (TypeError, ValueError):
            return None
    return timestamp / 1000 if timestamp > 1e12 else timestamp


def select_resource_monitor_history_events(events, now=None, retention_seconds=RESOURCE_MONITOR_HISTORY_SECONDS):
    cutoff = float(time.time() if now is None else now) - retention_seconds
    selected_indexes = []
    boundary_by_service = {}
    for index, event in enumerate(events):
        timestamp = get_resource_monitor_event_timestamp(event)
        if timestamp is None:
            continue
        if timestamp >= cutoff:
            selected_indexes.append(index)
        else:
            boundary_by_service[str(event.get("service") or "")] = index
    selected_indexes.extend(boundary_by_service.values())
    return [events[index] for index in sorted(set(selected_indexes))]


def load_resource_monitor_event_file(path):
    try:
        lines = Path(path).read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []

    events = []
    for line in lines:
        try:
            event = json.loads(line)
        except (TypeError, ValueError):
            continue
        if isinstance(event, dict):
            events.append(event)
    return events


def read_resource_monitor_events(app_dir, limit=None, now=None):
    events = load_resource_monitor_event_file(resource_monitor_log_path(app_dir))
    if limit is not None:
        return events[-max(1, int(limit)):]
    return select_resource_monitor_history_events(events, now=now)


def append_resource_monitor_event(app_dir, service, event_type, message, **details):
    path = resource_monitor_log_path(app_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    event = {
        "at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "timestamp": int(time.time()),
        "service": service,
        "type": event_type,
        "message": message,
    }
    event.update(details)
    with path.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")

    try:
        if path.stat().st_size > RESOURCE_MONITOR_LOG_MAX_BYTES:
            now = event["timestamp"]
            with resource_monitor_log_prune_lock:
                last_pruned_at = resource_monitor_log_pruned_at.get(str(path), 0)
                should_prune = now - last_pruned_at >= RESOURCE_MONITOR_LOG_PRUNE_INTERVAL_SECONDS
                if should_prune:
                    resource_monitor_log_pruned_at[str(path)] = now
            if should_prune:
                retained = select_resource_monitor_history_events(
                    load_resource_monitor_event_file(path),
                    now=now,
                    retention_seconds=RESOURCE_MONITOR_LOG_RETENTION_SECONDS,
                )
                path.write_text(
                    "\n".join(json.dumps(item, ensure_ascii=False) for item in retained) + "\n",
                    encoding="utf-8",
                )
    except OSError:
        pass


def snapshot_resource_monitor_job():
    with resource_monitor_state_lock:
        return dict(resource_monitor_job_state)


def get_resource_monitor_readiness(app_dir, settings=None, detect_smart=False):
    config = settings or load_resource_monitor_settings(app_dir)
    items = {}
    try:
        data = mihomo_api_request(app_dir, "/proxies", timeout=4)
        proxies = data.get("proxies", data)
        if not isinstance(proxies, dict):
            proxies = {}
    except Exception as error:
        return {
            "ready": False,
            "message": str(error),
            "services": {
                key: {"ready": False, "group": item["group"], "message": "Mihomo недоступен"}
                for key, item in config["services"].items()
                if item["enabled"]
            },
        }

    ready = True
    for key, item in config["services"].items():
        if not item["enabled"] and not detect_smart:
            continue
        group_name = item["group"]
        group = proxies.get(group_name)
        group_type = str(group.get("type") or "").strip().casefold() if isinstance(group, dict) else ""
        if detect_smart and group_type == "smart":
            item.update(mode="prizrak", enabled=True)
            config["enabled"] = True
        if not item["enabled"]:
            continue
        options = group.get("all") if isinstance(group, dict) else None
        smart = resource_monitor_mode(item) == "prizrak"
        allowed = None if smart else resource_monitor_source_nodes(item, proxies)
        item_ready = (
            group_type in ({"smart"} if smart else {"select", "selector"})
            and isinstance(options, list)
            and any(
                is_resource_monitor_node_candidate(option, proxies)
                and (allowed is None or str(option or "") in allowed)
                for option in options
            )
        )
        if not item_ready:
            ready = False
        items[key] = {
            "ready": item_ready,
            "group": group_name,
            "message": "" if item_ready else ("Нужна непустая группа smart" if smart else "Нужна непустая группа select"),
        }
    return {"ready": ready, "message": "" if ready else "Не все группы готовы", "services": items}


def get_resource_monitor_status(app_dir):
    config = load_resource_monitor_settings(app_dir)
    readiness = get_resource_monitor_readiness(app_dir, config, detect_smart=True)
    return {
        "ok": True,
        "config": config,
        "smartSupport": get_resource_smart_support(app_dir),
        "runtime": load_resource_monitor_runtime(app_dir),
        "events": read_resource_monitor_events(app_dir),
        "readiness": readiness,
        "job": snapshot_resource_monitor_job(),
    }


def load_resource_monitor_proxy_snapshot(app_dir):
    data = mihomo_api_request(app_dir, "/proxies", timeout=5)
    proxies = data.get("proxies", data)
    if not isinstance(proxies, dict):
        raise RuntimeError("Mihomo вернул некорректный список нод")
    proxies = dict(proxies)
    providers = {}

    try:
        provider_data = mihomo_api_request(app_dir, "/providers/proxies", timeout=5)
        providers = provider_data.get("providers", provider_data)
        if not isinstance(providers, dict):
            return proxies, {}
        for provider_name, provider in providers.items():
            provider_proxies = provider.get("proxies") if isinstance(provider, dict) else None
            if not isinstance(provider_proxies, list):
                continue
            for proxy in provider_proxies:
                if not isinstance(proxy, dict):
                    continue
                name = str(proxy.get("name") or "")
                if name and name not in proxies:
                    proxies[name] = {**proxy, "_mihui_provider": str(provider_name)}
                elif name and isinstance(proxies.get(name), dict):
                    proxy_type = str(proxies[name].get("type") or "").strip().casefold()
                    if proxy_type in RESOURCE_MONITOR_GROUP_TYPES:
                        continue
                    merged = {**proxies[name], "_mihui_provider": str(provider_name)}
                    provider_delay = get_proxy_delay(proxy)
                    if provider_delay is not None:
                        merged["delay"] = provider_delay
                    proxies[name] = merged
    except Exception:
        pass

    return proxies, providers


def load_resource_monitor_proxies(app_dir):
    proxies, _ = load_resource_monitor_proxy_snapshot(app_dir)

    return proxies


def resource_monitor_delay(app_dir, node, endpoint, timeout_ms, proxy=None):
    encoded_node = urllib.parse.quote(node, safe="")
    provider = str(proxy.get("_mihui_provider") or "") if isinstance(proxy, dict) else ""
    query_params = {"url": endpoint["url"], "timeout": timeout_ms}
    if provider:
        encoded_provider = urllib.parse.quote(provider, safe="")
        path = f"/providers/proxies/{encoded_provider}/{encoded_node}/healthcheck"
    else:
        query_params["expected"] = endpoint["expected"]
        path = f"/proxies/{encoded_node}/delay"
    query = urllib.parse.urlencode(query_params)
    data = mihomo_api_request(
        app_dir,
        f"{path}?{query}",
        timeout=max(2, int(timeout_ms / 1000) + 2),
    )
    delay = data.get("delay") if isinstance(data, dict) else None
    if isinstance(delay, bool) or not isinstance(delay, (int, float)) or delay < 0:
        raise RuntimeError("Mihomo не вернул корректный результат измерения задержки")
    return int(delay)


def probe_resource_node(app_dir, service, node, timeout_ms, proxies=None):
    delays = []
    proxy = proxies.get(node) if isinstance(proxies, dict) else None
    for endpoint in RESOURCE_MONITOR_SERVICES[service]["endpoints"]:
        try:
            delays.append(resource_monitor_delay(app_dir, node, endpoint, timeout_ms, proxy))
        except Exception as error:
            return {
                "ok": False,
                "delay": None,
                "message": f"{urllib.parse.urlsplit(endpoint['url']).hostname}: {error}",
            }
    return {"ok": True, "delay": max(delays) if delays else None, "message": ""}


def resource_monitor_group_leaf_nodes(group_name, proxies, visiting=None):
    name = str(group_name or "")
    if not name:
        return []
    path = set(visiting or ())
    if name in path:
        return []
    path.add(name)
    proxy = proxies.get(name)
    proxy_type = str(proxy.get("type") or "").strip().casefold() if isinstance(proxy, dict) else ""
    if proxy_type not in RESOURCE_MONITOR_GROUP_TYPES:
        return [name] if is_resource_monitor_node_candidate(name, proxies) else []
    options = proxy.get("all") if isinstance(proxy, dict) else None
    if not isinstance(options, list):
        return []
    nodes = []
    for option in options:
        option_name = str(option or "")
        for node in resource_monitor_group_leaf_nodes(option_name, proxies, path):
            if node not in nodes:
                nodes.append(node)
    return nodes


def resource_monitor_source_tiers(service_settings, proxies):
    source_names = service_settings.get("sources") if isinstance(service_settings, dict) else None
    if not isinstance(source_names, list) or not source_names:
        return None
    tiers = []
    assigned = set()
    for source_name in source_names:
        normalized_source = str(source_name or "")
        source = proxies.get(normalized_source)
        options = source.get("all") if isinstance(source, dict) else None
        nested = (
            isinstance(options, list)
            and any(
                str((proxies.get(str(option or "")) or {}).get("type") or "").strip().casefold()
                in RESOURCE_MONITOR_GROUP_TYPES
                for option in options
                if isinstance(proxies.get(str(option or "")), dict)
            )
        )
        entries = options if nested and isinstance(options, list) else [normalized_source]
        for entry in entries:
            tier_name = str(entry or "")
            nodes = [
                node
                for node in resource_monitor_group_leaf_nodes(tier_name, proxies)
                if node not in assigned
            ]
            if not nodes:
                continue
            assigned.update(nodes)
            tiers.append({"name": tier_name, "nodes": set(nodes)})
    return tiers


def resource_monitor_source_nodes(service_settings, proxies):
    tiers = resource_monitor_source_tiers(service_settings, proxies)
    if tiers is None:
        return None
    allowed = set()
    for tier in tiers:
        allowed.update(tier["nodes"])
    return allowed


def resource_monitor_node_tier_index(node, tiers):
    if tiers is None:
        return 0
    for index, tier in enumerate(tiers):
        if node in tier["nodes"]:
            return index
    return None


def resource_monitor_candidate_tiers(group, proxies, current, quarantine, limit, tiers, reserve=None):
    if tiers is None:
        return [
            {
                "name": "",
                "nodes": None,
                "candidates": resource_monitor_candidates(
                    group,
                    proxies,
                    current,
                    quarantine,
                    limit,
                    reserve=reserve,
                ),
            }
        ]
    return [
        {
            "name": tier["name"],
            "nodes": tier["nodes"],
            "candidates": resource_monitor_candidates(
                group,
                proxies,
                current,
                quarantine,
                limit,
                tier["nodes"],
                reserve=reserve,
            ),
        }
        for tier in tiers
    ]


def resource_monitor_candidates(group, proxies, current, quarantine, limit, allowed=None, reserve=None):
    now = int(time.time())
    checked = {entry["node"]: entry for entry in (reserve or [])}
    candidates = []
    options = group.get("all") if isinstance(group, dict) else []
    if not isinstance(options, list):
        return []
    for order, option in enumerate(options):
        name = str(option or "")
        if not name or name == current or name.upper() in RESOURCE_MONITOR_BUILTINS:
            continue
        until = quarantine.get(name)
        if isinstance(until, (int, float)) and int(until) > now:
            continue
        if not is_resource_monitor_node_candidate(name, proxies):
            continue
        if allowed is not None and name not in allowed:
            continue
        proxy = proxies.get(name, {})
        known_delay = get_proxy_delay(proxy)
        result = checked.get(name)
        rank = 0 if result and result["ok"] else 2 if result else 1
        if result and result["ok"]:
            known_delay = result["delay"]
        candidates.append((rank, known_delay if known_delay is not None else 10**9, order, name))
    candidates.sort()
    return [name for _, _, _, name in candidates[:limit]]


def start_resource_monitor_reserve_refresh(app_dir, services=None, group=None):
    threading.Thread(
        target=refresh_resource_monitor_reserve,
        args=(Path(app_dir), services, group),
        daemon=True,
    ).start()


def refresh_resource_monitor_reserve(app_dir, services=None, group=None):
    with resource_monitor_lock:
        settings = load_resource_monitor_settings(app_dir)
        selected = [
            service for service, config in settings["services"].items()
            if resource_monitor_mode(config) == "mihui" and (services is None or service in services)
            and (group is None or config["group"] == group)
        ]
        if not selected:
            return
        runtime = load_resource_monitor_runtime(app_dir)
        try:
            proxies = load_resource_monitor_proxies(app_dir)
            for service in selected:
                config = settings["services"][service]
                item = runtime["services"][service]
                proxy_group = proxies.get(config["group"], {})
                if str(proxy_group.get("type") or "").casefold() not in {"select", "selector"}:
                    continue
                current = str(proxy_group.get("now") or "")
                tiers = resource_monitor_candidate_tiers(
                    proxy_group, proxies, current, item["quarantine"],
                    settings["maxAlternatives"], resource_monitor_source_tiers(config, proxies),
                )
                results = []
                seen = set()
                for priority, tier in enumerate(tiers):
                    for node in tier["candidates"]:
                        if node in seen or len(results) >= settings["maxAlternatives"]:
                            continue
                        seen.add(node)
                        result = probe_resource_node(app_dir, service, node, settings["timeoutMs"], proxies)
                        results.append({"node": node, "priority": priority,
                                        "checkedAt": int(time.time()), **result})
                results.sort(key=lambda entry: (
                    entry["priority"], not entry["ok"],
                    entry["delay"] if entry["delay"] is not None else 10**9,
                ))
                item["reserve"] = results
                item["reserveCheckedAt"] = int(time.time())
                save_resource_monitor_runtime(app_dir, runtime)
        except Exception as error:
            for service in selected:
                append_resource_monitor_event(app_dir, service, "reserve_failed", str(error))


def select_resource_monitor_fastest_nodes(app_dir, settings, proxies):
    runtime = load_resource_monitor_runtime(app_dir)
    results = {}
    ok = True
    for service, service_settings in settings["services"].items():
        if resource_monitor_mode(service_settings) != "mihui":
            continue
        group_name = service_settings["group"]
        group = proxies.get(group_name)
        if not isinstance(group, dict) or str(group.get("type") or "").casefold() not in {"select", "selector"}:
            continue
        options = group.get("all")
        tiers = resource_monitor_source_tiers(service_settings, proxies)
        candidate_tiers = resource_monitor_candidate_tiers(
            group,
            proxies,
            "",
            runtime["services"][service]["quarantine"],
            len(options) if isinstance(options, list) else 0,
            tiers,
        )
        candidates = next(
            (tier["candidates"] for tier in candidate_tiers if tier["candidates"]),
            [],
        )
        selected = candidates[0] if candidates else ""
        selected_proxy = proxies.get(selected)
        current = str(group.get("now") or "") if isinstance(group, dict) else ""
        selected_delay = get_proxy_delay(selected_proxy) if isinstance(selected_proxy, dict) else None
        allowed = resource_monitor_source_nodes(service_settings, proxies)
        current_allowed = allowed is None or current in allowed
        if not selected or (selected_delay is None and current_allowed):
            results[service] = {"ok": True, "changed": False, "now": current}
            continue
        if current == selected:
            results[service] = {"ok": True, "changed": False, "now": selected}
            continue

        result = select_proxy_group(app_dir, group_name, selected)
        results[service] = result
        if result["ok"]:
            group["now"] = selected
        else:
            ok = False
    return {"ok": ok, "services": results}


def refresh_resource_monitor_provider_delays(
    app_dir,
    settings,
    proxies,
    services=None,
    providers=None,
):
    selected_services = set(services or settings["services"])
    monitored_nodes = set()
    for service, service_settings in settings["services"].items():
        if service not in selected_services or resource_monitor_mode(service_settings) != "mihui":
            continue
        group = proxies.get(service_settings["group"])
        if not isinstance(group, dict) or str(group.get("type") or "").casefold() not in {"select", "selector"}:
            continue
        options = group.get("all")
        allowed = resource_monitor_source_nodes(service_settings, proxies)
        if isinstance(options, list):
            monitored_nodes.update(
                str(option or "")
                for option in options
                if allowed is None or str(option or "") in allowed
            )

    if providers is None:
        data = mihomo_api_request(app_dir, "/providers/proxies", timeout=5)
        providers = data.get("providers", data)
        if not isinstance(providers, dict):
            raise RuntimeError("Mihomo вернул некорректный список подписок")

    checked = []
    timeout = max(10, int(settings["timeoutMs"] / 1000) + 10)
    for provider_name, provider in providers.items():
        provider_nodes = provider.get("proxies") if isinstance(provider, dict) else None
        if not isinstance(provider_nodes, list):
            continue
        names = {
            str(proxy.get("name") or "")
            for proxy in provider_nodes
            if isinstance(proxy, dict)
        }
        if not monitored_nodes.intersection(names):
            continue
        encoded_provider = urllib.parse.quote(str(provider_name), safe="")
        try:
            mihomo_api_request(
                app_dir,
                f"/providers/proxies/{encoded_provider}/healthcheck",
                timeout=timeout,
            )
        except Exception:
            continue
        checked.append(str(provider_name))
    return checked


def run_resource_monitor_startup_cycle(app_dir):
    settings = load_resource_monitor_settings(app_dir)
    if not settings["enabled"] or not any(resource_monitor_mode(item) == "mihui" for item in settings["services"].values()):
        return {"ok": True, "selection": {"ok": True, "services": {}}, "runtime": None}

    proxies, providers = load_resource_monitor_proxy_snapshot(app_dir)
    try:
        refresh_resource_monitor_provider_delays(
            app_dir,
            settings,
            proxies,
            providers=providers,
        )
    except Exception:
        pass
    del providers
    proxies = load_resource_monitor_proxies(app_dir)
    selection = select_resource_monitor_fastest_nodes(app_dir, settings, proxies)
    runtime = run_resource_monitor_cycle(app_dir, proxies=proxies)
    return {"ok": selection["ok"], "selection": selection, "runtime": runtime}


def is_resource_monitor_node_candidate(name, proxies):
    normalized_name = str(name or "")
    if not normalized_name or normalized_name.upper() in RESOURCE_MONITOR_BUILTINS:
        return False
    proxy = proxies.get(normalized_name)
    if proxy is None:
        return True
    if not isinstance(proxy, dict):
        return False
    return simple_server_candidate(normalized_name, proxies) and proxy.get("alive") is not False


def mark_resource_monitor_drift(app_dir, runtime, service, group_name, message):
    item = runtime["services"][service]
    if item.get("state") != "needs_sync" or item.get("message") != message:
        append_resource_monitor_event(
            app_dir,
            service,
            "config_drift",
            message,
            group=group_name,
        )
    item.update(
        {
            "state": "needs_sync",
            "checkedAt": int(time.time()),
            "delay": None,
            "message": message,
        }
    )


def switch_resource_monitor_node(
    app_dir,
    settings,
    item,
    service,
    group_name,
    current,
    selected,
    delay,
    reason,
    quarantine,
    previous_delay=None,
    threshold=None,
    quarantine_current=True,
    expected_snapshot=None,
):
    if expected_snapshot is None:
        selection = select_proxy_group(app_dir, group_name, selected)
    else:
        selection = select_proxy_group(app_dir, group_name, selected, expected_snapshot=expected_snapshot)
    if not selection["ok"] or selection.get("changed") is False:
        item["message"] = selection.get("message") or "Mihomo не подтвердил переключение"
        append_resource_monitor_event(
            app_dir,
            service,
            "switch_failed",
            item["message"],
            node=current,
            target=selected,
        )
        return False

    switched_at = int(time.time())
    if quarantine_current:
        quarantine[current] = switched_at + settings["quarantineSeconds"]
    item.update(
        {
            "state": "available",
            "currentNode": selected,
            "delay": delay,
            "consecutiveFailures": 0,
            "consecutiveSlowChecks": 0,
            "priorityRecoveryCandidate": "",
            "priorityRecoveryChecks": 0,
            "historyInitialized": True,
            "message": "Ресурс доступен",
            "lastSwitch": {
                "at": switched_at,
                "from": current,
                "to": selected,
                "reason": reason,
            },
            "quarantine": quarantine,
        }
    )
    event = {
        "node": selected,
        "previousNode": current,
        "delay": delay,
        "previousDelay": previous_delay,
        "threshold": threshold,
        "reason": reason,
    }
    if quarantine_current:
        event["quarantineUntil"] = quarantine[current]
    append_resource_monitor_event(
        app_dir,
        service,
        "switch",
        f"Нода переключена: {current} → {selected}",
        **event,
    )
    return True


def run_resource_monitor_service(app_dir, settings, runtime, service, proxies, force_switch=False):
    service_settings = settings["services"][service]
    if resource_monitor_mode(service_settings) != "mihui":
        return
    group_name = service_settings["group"]
    group = proxies.get(group_name)
    group_type = str(group.get("type") or "").strip().casefold() if isinstance(group, dict) else ""
    if group_type == "smart":
        return
    options = group.get("all") if isinstance(group, dict) else None
    tiers = resource_monitor_source_tiers(service_settings, proxies)
    allowed = resource_monitor_source_nodes(service_settings, proxies)
    if (
        group_type not in {"select", "selector"}
        or not isinstance(options, list)
        or not any(
            is_resource_monitor_node_candidate(option, proxies)
            and (allowed is None or str(option or "") in allowed)
            for option in options
        )
    ):
        mark_resource_monitor_drift(
            app_dir,
            runtime,
            service,
            group_name,
            f"Группа {group_name} отсутствует или не готова",
        )
        return

    item = runtime["services"][service]
    now = int(time.time())
    quarantine = {
        name: int(until)
        for name, until in item.get("quarantine", {}).items()
        if isinstance(until, (int, float)) and int(until) > now
    }
    item["quarantine"] = quarantine
    current = str(group.get("now") or "")
    current_tier_index = resource_monitor_node_tier_index(current, tiers)
    item["currentNode"] = current
    item["checkedAt"] = now
    if not current:
        mark_resource_monitor_drift(app_dir, runtime, service, group_name, f"В группе {group_name} не выбрана нода")
        return

    previous_state = item.get("state")
    previous_slow_checks = int(item.get("consecutiveSlowChecks") or 0)
    snapshot = {"type": group["type"], "now": current, "all": list(options)} if force_switch else None
    result = (
        probe_resource_node(app_dir, service, current, settings["timeoutMs"], proxies)
        if not force_switch and (allowed is None or current in allowed)
        else {
            "ok": False,
            "delay": None,
            "message": (
                "Смена ноды по запросу пользователя" if force_switch
                else "Текущая нода не входит в выбранные группы-источники"
            ),
        }
    )
    failover_timeout_ms = min(settings["timeoutMs"], RESOURCE_MONITOR_FAILOVER_TIMEOUT_MS)
    failures = int(item.get("consecutiveFailures") or 0)
    while not result["ok"] and not force_switch:
        item["consecutiveSlowChecks"] = 0
        failures = min(settings["failureThreshold"], failures + 1)
        item.update(
            {
                "state": "warning" if failures < settings["failureThreshold"] else "error",
                "delay": None,
                "consecutiveFailures": failures,
                "message": result["message"],
            }
        )
        append_resource_monitor_event(
            app_dir,
            service,
            "failure",
            f"Проверка не пройдена ({failures}/{settings['failureThreshold']})",
            node=current,
            detail=result["message"],
        )
        if failures >= settings["failureThreshold"]:
            break
        result = probe_resource_node(app_dir, service, current, failover_timeout_ms, proxies)

    latency_switch = False
    proactive_switch = False
    latency_threshold = None
    switch_reason = result["message"]
    if result["ok"]:
        current_delay = int(result["delay"])
        if tiers is not None and isinstance(current_tier_index, int) and current_tier_index > 0:
            preferred_tiers = resource_monitor_candidate_tiers(
                group,
                proxies,
                current,
                quarantine,
                settings["maxAlternatives"],
                tiers[:current_tier_index],
            )
            preferred = None
            for tier in preferred_tiers:
                for candidate in tier["candidates"]:
                    candidate_result = probe_resource_node(
                        app_dir,
                        service,
                        candidate,
                        settings["timeoutMs"],
                        proxies,
                    )
                    if candidate_result["ok"]:
                        preferred = (
                            tier["name"],
                            candidate,
                            int(candidate_result["delay"]),
                        )
                        break
                if preferred:
                    break

            if preferred:
                preferred_group, preferred_node, preferred_delay = preferred
                recovery_key = f"{preferred_group}\n{preferred_node}"
                recovery_checks = (
                    int(item.get("priorityRecoveryChecks") or 0) + 1
                    if item.get("priorityRecoveryCandidate") == recovery_key
                    else 1
                )
                item["priorityRecoveryCandidate"] = recovery_key
                item["priorityRecoveryChecks"] = recovery_checks
                if recovery_checks < RESOURCE_MONITOR_PRIORITY_RECOVERY_THRESHOLD:
                    item.update(
                        {
                            "state": "available",
                            "delay": current_delay,
                            "consecutiveFailures": 0,
                            "consecutiveSlowChecks": 0,
                            "message": (
                                f"Проверяется возврат к {preferred_group} "
                                f"({recovery_checks}/{RESOURCE_MONITOR_PRIORITY_RECOVERY_THRESHOLD})"
                            ),
                        }
                    )
                    if previous_slow_checks > 0:
                        append_resource_monitor_event(
                            app_dir,
                            service,
                            "latency_recovered",
                            f"{RESOURCE_MONITOR_SERVICES[service]['title']}: задержка нормализовалась",
                            node=current,
                            delay=current_delay,
                        )
                    elif previous_state in {"warning", "error", "needs_sync"}:
                        append_resource_monitor_event(
                            app_dir,
                            service,
                            "recovered",
                            f"{RESOURCE_MONITOR_SERVICES[service]['title']} снова доступен",
                            node=current,
                            delay=current_delay,
                        )
                    elif not item.get("historyInitialized"):
                        append_resource_monitor_event(
                            app_dir,
                            service,
                            "available",
                            f"{RESOURCE_MONITOR_SERVICES[service]['title']} доступен",
                            node=current,
                            delay=current_delay,
                        )
                    item["historyInitialized"] = True
                    return
                switch_resource_monitor_node(
                    app_dir,
                    settings,
                    item,
                    service,
                    group_name,
                    current,
                    preferred_node,
                    preferred_delay,
                    f"Возврат к приоритетной группе {preferred_group}",
                    quarantine,
                    previous_delay=current_delay,
                    quarantine_current=False,
                )
                return

            item["priorityRecoveryCandidate"] = ""
            item["priorityRecoveryChecks"] = 0
        else:
            item["priorityRecoveryCandidate"] = ""
            item["priorityRecoveryChecks"] = 0

        critical_latency = current_delay > settings["latencyThresholdMs"]
        last_switch = item.get("lastSwitch")
        proactive_cooldown = (
            isinstance(last_switch, dict)
            and isinstance(last_switch.get("at"), (int, float))
            and int(last_switch["at"]) + settings["quarantineSeconds"] > now
        )
        proactive_latency = (
            settings["proactiveSwitchEnabled"]
            and not proactive_cooldown
            and settings["proactiveLatencyThresholdMs"] <= current_delay
            and not critical_latency
        )
        if not critical_latency and not proactive_latency:
            item.update(
                {
                    "state": "available",
                    "delay": current_delay,
                    "consecutiveFailures": 0,
                    "consecutiveSlowChecks": 0,
                    "message": "Ресурс доступен",
                }
            )
            if previous_slow_checks > 0:
                append_resource_monitor_event(
                    app_dir,
                    service,
                    "latency_recovered",
                    f"{RESOURCE_MONITOR_SERVICES[service]['title']}: задержка нормализовалась",
                    node=current,
                    delay=current_delay,
                )
            elif previous_state in {"warning", "error", "needs_sync"}:
                append_resource_monitor_event(
                    app_dir,
                    service,
                    "recovered",
                    f"{RESOURCE_MONITOR_SERVICES[service]['title']} снова доступен",
                    node=current,
                    delay=current_delay,
                )
            elif not item.get("historyInitialized"):
                append_resource_monitor_event(
                    app_dir,
                    service,
                    "available",
                    f"{RESOURCE_MONITOR_SERVICES[service]['title']} доступен",
                    node=current,
                    delay=current_delay,
                )
            item["historyInitialized"] = True
            return

        slow_checks = previous_slow_checks + 1
        latency_label = "Высокая задержка" if critical_latency else "Повышенная задержка"
        latency_threshold = (
            settings["latencyThresholdMs"]
            if critical_latency
            else settings["proactiveLatencyThresholdMs"]
        )
        item.update(
            {
                "state": "warning",
                "delay": current_delay,
                "consecutiveFailures": 0,
                "consecutiveSlowChecks": slow_checks,
                "message": f"{latency_label}: {current_delay} мс",
            }
        )
        append_resource_monitor_event(
            app_dir,
            service,
            "high_latency",
            f"{latency_label}: {current_delay} мс ({slow_checks}/{RESOURCE_MONITOR_SLOW_CHECK_THRESHOLD})",
            node=current,
            delay=current_delay,
            threshold=latency_threshold,
        )
        if slow_checks < RESOURCE_MONITOR_SLOW_CHECK_THRESHOLD:
            return
        latency_switch = True
        proactive_switch = proactive_latency
        switch_reason = (
            f"Упреждающая замена: {current_delay} мс"
            if proactive_switch
            else f"Высокая задержка: {current_delay} мс"
        )

    if not result["ok"] and not force_switch:
        try:
            refresh_resource_monitor_provider_delays(
                app_dir,
                settings,
                proxies,
                services=[service],
            )
            refreshed_proxies = load_resource_monitor_proxies(app_dir)
            refreshed_group = refreshed_proxies.get(group_name)
            if isinstance(refreshed_group, dict):
                proxies = refreshed_proxies
                group = refreshed_group
                tiers = resource_monitor_source_tiers(service_settings, proxies)
                allowed = resource_monitor_source_nodes(service_settings, proxies)
        except Exception:
            pass

    candidate_tiers = resource_monitor_candidate_tiers(
        group,
        proxies,
        current,
        quarantine,
        settings["maxAlternatives"],
        tiers,
        reserve=item.get("reserve"),
    )
    if latency_switch and tiers is not None:
        refreshed_tier_index = resource_monitor_node_tier_index(current, tiers)
        candidate_tiers = (
            [candidate_tiers[refreshed_tier_index]]
            if isinstance(refreshed_tier_index, int) and refreshed_tier_index < len(candidate_tiers)
            else []
        )
    if proactive_switch:
        for tier in candidate_tiers:
            tier["candidates"] = tier["candidates"][:1]
    candidates = [
        candidate
        for tier in candidate_tiers
        for candidate in tier["candidates"]
    ]
    successful = []
    candidate_timeout_ms = settings["timeoutMs"] if latency_switch else failover_timeout_ms
    for tier in candidate_tiers:
        tier_successful = []
        for candidate in tier["candidates"]:
            candidate_result = probe_resource_node(app_dir, service, candidate, candidate_timeout_ms, proxies)
            if candidate_result["ok"]:
                tier_successful.append((candidate_result["delay"], candidate))
                if not latency_switch:
                    break
        if tier_successful:
            successful = tier_successful
            break

    if latency_switch:
        required_delay = (
            result["delay"] - settings["minimumLatencyImprovementMs"]
            if proactive_switch
            else result["delay"] * (1 - RESOURCE_MONITOR_MIN_LATENCY_IMPROVEMENT_RATIO)
        )
        successful = [candidate for candidate in successful if candidate[0] <= required_delay]
        if not successful:
            item.update(
                {
                    "state": "warning",
                    "consecutiveSlowChecks": 0,
                    "message": "Более быстрая нода не найдена",
                }
            )
            append_resource_monitor_event(
                app_dir,
                service,
                "latency_no_better",
                "Более быстрая нода не найдена",
                node=current,
                delay=result["delay"],
                requiredDelay=int(required_delay),
                alternatives=candidates,
            )
            return
    elif not successful:
        item["message"] = "Подходящая нода не найдена"
        append_resource_monitor_event(
            app_dir,
            service,
            "unavailable",
            "Подходящая нода не найдена",
            node=current,
            alternatives=candidates,
        )
        return

    delay, selected = min(successful)
    switched = switch_resource_monitor_node(
        app_dir,
        settings,
        item,
        service,
        group_name,
        current,
        selected,
        delay,
        switch_reason,
        quarantine,
        previous_delay=result["delay"] if latency_switch else None,
        threshold=latency_threshold,
        expected_snapshot=snapshot,
    )
    if not switched and latency_switch:
        item["consecutiveSlowChecks"] = 0


def run_resource_monitor_cycle(app_dir, services=None, proxies=None, force_switch=False, expected_group=None,
                               expected_snapshot=None):
    with resource_monitor_lock:
        settings = load_resource_monitor_settings(app_dir)
        selected_services = services or [
            key for key, item in settings["services"].items() if resource_monitor_mode(item) == "mihui"
        ]
        if expected_group is not None and (not settings["enabled"] or any(
            settings["services"].get(service, {}).get("group") != expected_group
            or resource_monitor_mode(settings["services"].get(service, {})) != "mihui"
            for service in selected_services
        )):
            raise ValueError("Состояние группы изменилось. Обновите список и попробуйте снова")
        runtime = load_resource_monitor_runtime(app_dir)
        previous_switches = {
            service: dict(item.get("lastSwitch") or {})
            for service, item in runtime["services"].items()
        }
        try:
            if proxies is None:
                proxies = load_resource_monitor_proxies(app_dir)
            if expected_snapshot is not None:
                live = proxies.get(expected_group) or {}
                if any(live.get(field) != value for field, value in expected_snapshot.items()):
                    raise ValueError("Состояние группы изменилось. Повторите выбор")
            for service in selected_services:
                if service in RESOURCE_MONITOR_SERVICES and resource_monitor_mode(settings["services"][service]) == "mihui":
                    run_resource_monitor_service(app_dir, settings, runtime, service, proxies, force_switch=force_switch)
        except Exception as error:
            if expected_snapshot is not None:
                raise
            for service in selected_services:
                if service in RESOURCE_MONITOR_SERVICES:
                    mark_resource_monitor_drift(
                        app_dir,
                        runtime,
                        service,
                        settings["services"][service]["group"],
                        f"Mihomo недоступен: {error}",
                    )
        runtime["lastCycleAt"] = int(time.time())
        save_resource_monitor_runtime(app_dir, runtime)
        if force_switch:
            switched_services = [
                service for service in selected_services
                if runtime["services"][service].get("lastSwitch")
                and runtime["services"][service]["lastSwitch"] != previous_switches[service]
            ]
            if switched_services:
                start_resource_monitor_reserve_refresh(app_dir, services=switched_services)
        return runtime


def run_resource_monitor_job(app_dir, services=None, startup=False, force_switch=False):
    try:
        if startup:
            run_resource_monitor_startup_cycle(app_dir)
        else:
            run_resource_monitor_cycle(app_dir, services, force_switch=force_switch)
    finally:
        with resource_monitor_state_lock:
            resource_monitor_job_state.update(
                {
                    "running": False,
                    "services": [],
                    "finishedAt": int(time.time()),
                }
            )


def start_resource_monitor_check(app_dir, services=None, startup=False, force_switch=False):
    settings = load_resource_monitor_settings(app_dir)
    if not settings["enabled"]:
        return {"ok": False, "message": "Управление ресурсами выключено"}
    services = [key for key, item in settings["services"].items()
                if resource_monitor_mode(item) == "mihui" and (services is None or key in services)]
    if not services:
        return {"ok": False, "message": "Нет ресурсов под управлением MihUI"}
    with resource_monitor_state_lock:
        if resource_monitor_job_state["running"]:
            return {"ok": False, "message": "Проверка ресурсов уже выполняется", "job": dict(resource_monitor_job_state)}
        resource_monitor_job_state.update(
            {
                "running": True,
                "services": list(services or RESOURCE_MONITOR_SERVICES),
                "startedAt": int(time.time()),
                "finishedAt": None,
            }
        )
    thread = threading.Thread(
        target=run_resource_monitor_job,
        args=(Path(app_dir), services, startup, force_switch),
        daemon=True,
    )
    thread.start()
    return {"ok": True, "job": snapshot_resource_monitor_job()}


def resource_monitor_worker(app_dir):
    startup_pending = True
    startup_due_at = time.monotonic() + RESOURCE_MONITOR_STARTUP_WARMUP_SECONDS
    while True:
        time.sleep(5)
        settings = load_resource_monitor_settings(app_dir)
        if not settings["enabled"] or snapshot_resource_monitor_job()["running"] or not any(
            resource_monitor_mode(item) == "mihui" for item in settings["services"].values()
        ):
            continue
        if startup_pending:
            if time.monotonic() < startup_due_at:
                continue
            result = start_resource_monitor_check(app_dir, startup=True)
            if result["ok"]:
                startup_pending = False
            continue
        runtime = load_resource_monitor_runtime(app_dir)
        now = int(time.time())
        due = []
        for service, item in settings["services"].items():
            if resource_monitor_mode(item) != "mihui":
                continue
            checked_at = runtime["services"][service].get("checkedAt")
            if not isinstance(checked_at, (int, float)) or now - int(checked_at) >= settings["intervalSeconds"]:
                due.append(service)
        if due:
            start_resource_monitor_check(app_dir, due)


def initialize_resource_monitor(app_dir):
    thread = threading.Thread(target=resource_monitor_worker, args=(Path(app_dir),), daemon=True)
    thread.start()


def default_whitelist_monitor_settings():
    return {
        "enabled": False,
        "yandexRelayEnabled": False,
        "actionMode": "observe",
        "intervalSeconds": 300,
        "confirmationThreshold": 3,
        "recoveryThreshold": 3,
        "controlFailureThreshold": 2,
        "timeoutMs": 5000,
        "proxyGroup": "PROXY",
        "positiveEndpoints": [dict(item) for item in WHITELIST_MONITOR_POSITIVE_ENDPOINTS],
        "controlEndpoints": [dict(item) for item in WHITELIST_MONITOR_CONTROL_ENDPOINTS],
    }


def whitelist_monitor_settings_path(app_dir):
    env = get_env(app_dir)
    return Path(
        env.get(
            "MIHUI_WHITELIST_MONITOR_SETTINGS_PATH",
            str(Path(app_dir) / "whitelist-monitor.json"),
        )
    )


def whitelist_monitor_runtime_path(app_dir):
    env = get_env(app_dir)
    return Path(
        env.get(
            "MIHUI_WHITELIST_MONITOR_RUNTIME_PATH",
            str(Path(app_dir) / "whitelist-monitor-runtime.json"),
        )
    )


def whitelist_monitor_log_path(app_dir):
    env = get_env(app_dir)
    return Path(
        env.get(
            "MIHUI_WHITELIST_MONITOR_LOG_PATH",
            str(Path(app_dir) / "whitelist-monitor.jsonl"),
        )
    )


def whitelist_domain_list_snapshot_path(app_dir):
    env = get_env(app_dir)
    return Path(
        env.get(
            "MIHUI_WHITELIST_DOMAIN_SNAPSHOT_PATH",
            str(Path(app_dir) / "whitelist-domains.json"),
        )
    )


def whitelist_domain_list_runtime_path(app_dir):
    env = get_env(app_dir)
    return Path(
        env.get(
            "MIHUI_WHITELIST_DOMAIN_RUNTIME_PATH",
            str(Path(app_dir) / "whitelist-domains-runtime.json"),
        )
    )


def normalize_whitelist_domain(value):
    domain = str(value or "").strip().lower().rstrip(".")
    if not domain or len(domain) > 253 or "." not in domain:
        raise ValueError("Некорректное доменное имя")
    if domain.startswith("*."):
        raise ValueError("Доменные маски с символом * не поддерживаются")
    try:
        ascii_domain = domain.encode("idna").decode("ascii")
    except UnicodeError as error:
        raise ValueError("Некорректное международное доменное имя") from error
    labels = ascii_domain.split(".")
    if any(
        not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label)
        for label in labels
    ):
        raise ValueError("Некорректная часть доменного имени")
    try:
        ipaddress.ip_address(ascii_domain)
    except ValueError:
        return ascii_domain
    raise ValueError("Укажите доменное имя, а не IP-адрес")


def parse_whitelist_domain_list(
    text,
    minimum=WHITELIST_DOMAIN_MIN_COUNT,
    maximum=WHITELIST_DOMAIN_MAX_COUNT,
):
    domains = []
    seen = set()
    for line_number, line in enumerate(str(text or "").splitlines(), 1):
        value = line.strip()
        if not value or value.startswith("#"):
            continue
        try:
            domain = normalize_whitelist_domain(value)
        except ValueError as error:
            raise ValueError(f"Некорректный домен белого списка в строке {line_number}: {error}") from error
        if domain not in seen:
            seen.add(domain)
            domains.append(domain)
    if not minimum <= len(domains) <= maximum:
        raise ValueError(
            f"Количество доменов белого списка должно быть от {minimum} до {maximum}"
        )
    return domains


def default_whitelist_domain_list_runtime():
    return {
        "lastAttemptAt": None,
        "lastSuccessAt": None,
        "lastError": "",
    }


def load_whitelist_domain_list_runtime(app_dir):
    defaults = default_whitelist_domain_list_runtime()
    saved = read_json_file(whitelist_domain_list_runtime_path(app_dir), {})
    return {
        key: saved.get(key, value)
        for key, value in defaults.items()
    }


def save_whitelist_domain_list_runtime(app_dir, runtime):
    write_json_atomic(whitelist_domain_list_runtime_path(app_dir), runtime)


def load_whitelist_domain_list_snapshot(app_dir):
    saved = read_json_file(whitelist_domain_list_snapshot_path(app_dir), {})
    domains = saved.get("domains")
    updated_at = saved.get("updatedAt")
    if not isinstance(domains, list) or not isinstance(updated_at, (int, float)):
        return None
    try:
        normalized = parse_whitelist_domain_list("\n".join(str(item) for item in domains))
    except ValueError:
        return None
    digest = hashlib.sha256("\n".join(normalized).encode("utf-8")).hexdigest()
    if saved.get("sha256") and saved.get("sha256") != digest:
        return None
    return {
        "source": WHITELIST_DOMAIN_SOURCE_NAME,
        "sourceUrl": WHITELIST_DOMAIN_SOURCE_URL,
        "updatedAt": int(updated_at),
        "count": len(normalized),
        "sha256": digest,
        "domains": normalized,
    }


def fetch_whitelist_domain_list_text():
    request = urllib.request.Request(
        WHITELIST_DOMAIN_SOURCE_URL,
        headers={
            "Accept": "text/plain",
            "User-Agent": "MihUI whitelist updater",
        },
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        content_length = response.headers.get("Content-Length")
        if content_length and int(content_length) > WHITELIST_DOMAIN_MAX_BYTES:
            raise ValueError("Список доменов белого списка слишком большой")
        payload = response.read(WHITELIST_DOMAIN_MAX_BYTES + 1)
    if len(payload) > WHITELIST_DOMAIN_MAX_BYTES:
        raise ValueError("Список доменов белого списка слишком большой")
    return payload.decode("utf-8-sig")


def snapshot_whitelist_domain_list_job():
    with whitelist_domain_list_state_lock:
        return dict(whitelist_domain_list_job_state)


def refresh_whitelist_domain_list(app_dir, now=None):
    checked_at = int(time.time() if now is None else now)
    with whitelist_domain_list_lock:
        runtime = load_whitelist_domain_list_runtime(app_dir)
        previous_snapshot = load_whitelist_domain_list_snapshot(app_dir)
        previous_error = str(runtime.get("lastError") or "")
        runtime["lastAttemptAt"] = checked_at
        try:
            domains = parse_whitelist_domain_list(fetch_whitelist_domain_list_text())
            digest = hashlib.sha256("\n".join(domains).encode("utf-8")).hexdigest()
            snapshot = {
                "source": WHITELIST_DOMAIN_SOURCE_NAME,
                "sourceUrl": WHITELIST_DOMAIN_SOURCE_URL,
                "updatedAt": checked_at,
                "count": len(domains),
                "sha256": digest,
                "domains": domains,
            }
            write_json_atomic(whitelist_domain_list_snapshot_path(app_dir), snapshot)
            runtime.update(
                {
                    "lastSuccessAt": checked_at,
                    "lastError": "",
                }
            )
            if (
                previous_snapshot is None
                or previous_snapshot.get("sha256") != digest
                or previous_error
            ):
                append_whitelist_monitor_event(
                    app_dir,
                    "domain_list_updated",
                    "Локальный список разрешённых доменов обновлён",
                    domainCount=len(domains),
                    source=WHITELIST_DOMAIN_SOURCE_NAME,
                )
            result = {"ok": True, "snapshot": snapshot, "message": ""}
        except Exception as error:
            message = str(error)
            runtime["lastError"] = message
            if message != previous_error:
                append_whitelist_monitor_event(
                    app_dir,
                    "domain_list_failed",
                    "Не удалось обновить локальный список разрешённых доменов",
                    error=message,
                    usingLastKnownGood=previous_snapshot is not None,
                )
            result = {
                "ok": False,
                "snapshot": previous_snapshot,
                "message": message,
            }
        save_whitelist_domain_list_runtime(app_dir, runtime)
        return result


def get_whitelist_domain_list_status(app_dir, include_domains=False, now=None):
    checked_at = int(time.time() if now is None else now)
    runtime = load_whitelist_domain_list_runtime(app_dir)
    snapshot = load_whitelist_domain_list_snapshot(app_dir)
    updated_at = snapshot.get("updatedAt") if snapshot else None
    last_attempt_at = runtime.get("lastAttemptAt")
    if updated_at is None:
        next_update_at = (
            int(last_attempt_at) + WHITELIST_DOMAIN_RETRY_SECONDS
            if isinstance(last_attempt_at, (int, float))
            else checked_at
        )
    elif checked_at - int(updated_at) >= WHITELIST_DOMAIN_REFRESH_SECONDS:
        next_update_at = (
            int(last_attempt_at) + WHITELIST_DOMAIN_RETRY_SECONDS
            if isinstance(last_attempt_at, (int, float))
            else checked_at
        )
    else:
        next_update_at = int(updated_at) + WHITELIST_DOMAIN_REFRESH_SECONDS
    status = {
        "ready": snapshot is not None,
        "source": WHITELIST_DOMAIN_SOURCE_NAME,
        "sourceUrl": WHITELIST_DOMAIN_SOURCE_PAGE,
        "updatedAt": updated_at,
        "count": snapshot.get("count", 0) if snapshot else 0,
        "sha256": snapshot.get("sha256", "") if snapshot else "",
        "stale": bool(
            updated_at is not None
            and checked_at - int(updated_at) >= WHITELIST_DOMAIN_STALE_SECONDS
        ),
        "lastAttemptAt": last_attempt_at,
        "lastSuccessAt": runtime.get("lastSuccessAt"),
        "lastError": str(runtime.get("lastError") or ""),
        "nextUpdateAt": next_update_at,
        "refreshSeconds": WHITELIST_DOMAIN_REFRESH_SECONDS,
        "job": snapshot_whitelist_domain_list_job(),
    }
    if include_domains:
        status["domains"] = list(snapshot.get("domains", [])) if snapshot else []
    return status


def get_whitelist_routing_hosts(app_dir, settings):
    snapshot = load_whitelist_domain_list_snapshot(app_dir)
    if snapshot is None:
        raise RuntimeError("локальный список разрешённых доменов ещё не загружен")
    return list(dict.fromkeys([*snapshot["domains"], *get_whitelist_allowed_hosts(settings)]))


def validate_whitelist_monitor_endpoint(item, kind, index):
    if not isinstance(item, dict):
        raise ValueError(f"Адрес {kind} № {index + 1} должен быть задан объектом")
    endpoint_id = str(item.get("id") or "").strip()
    name = str(item.get("name") or "").strip()
    url = str(item.get("url") or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", endpoint_id):
        raise ValueError(f"У адреса {kind} № {index + 1} некорректный идентификатор")
    if not name or len(name) > 80:
        raise ValueError(f"Укажите название адреса {kind} № {index + 1} длиной до 80 символов")
    if len(url) > 2048:
        raise ValueError(f"Ссылка адреса {kind} № {index + 1} слишком длинная")
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme.casefold() != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError(f"Адрес {kind} № {index + 1} должен содержать ссылку HTTPS без имени пользователя и пароля")
    return {
        "id": endpoint_id,
        "name": name,
        "url": url,
        "enabled": bool(item.get("enabled", True)),
    }


def validate_whitelist_monitor_settings(payload):
    if not isinstance(payload, dict):
        raise TypeError("Настройки должны быть объектом")

    ranges = {
        "intervalSeconds": (60, 3600),
        "confirmationThreshold": (2, 6),
        "recoveryThreshold": (2, 6),
        "controlFailureThreshold": (1, 5),
        "timeoutMs": (1000, 15000),
    }
    result = {
        "enabled": bool(payload.get("enabled", False)),
        "yandexRelayEnabled": bool(payload.get("yandexRelayEnabled", False)),
    }
    action_mode = str(payload.get("actionMode") or "observe").strip()
    if action_mode not in {"observe", "suggest", "automatic"}:
        raise ValueError("Режим actionMode должен быть observe, suggest или automatic")
    result["actionMode"] = action_mode
    for key, (minimum, maximum) in ranges.items():
        value = payload.get(key)
        if isinstance(value, bool) or not isinstance(value, int) or not minimum <= value <= maximum:
            raise ValueError(f"Значение {key} должно быть от {minimum} до {maximum}")
        result[key] = value

    proxy_group = str(payload.get("proxyGroup") or "").strip()
    if not proxy_group or len(proxy_group) > 128:
        raise ValueError("Не указана прокси-группа или её имя длиннее 128 символов")
    result["proxyGroup"] = proxy_group

    all_ids = set()
    for source_key, kind in (
        ("positiveEndpoints", "positive"),
        ("controlEndpoints", "control"),
    ):
        items = payload.get(source_key)
        if not isinstance(items, list) or not 1 <= len(items) <= WHITELIST_MONITOR_ENDPOINT_LIMIT:
            raise ValueError(
                f"Список {source_key} должен содержать от 1 до {WHITELIST_MONITOR_ENDPOINT_LIMIT} адресов"
            )
        normalized = []
        for index, item in enumerate(items):
            endpoint = validate_whitelist_monitor_endpoint(item, kind, index)
            if endpoint["id"] in all_ids:
                raise ValueError("Идентификаторы адресов должны быть уникальными")
            all_ids.add(endpoint["id"])
            normalized.append(endpoint)
        result[source_key] = normalized

    enabled_positive = sum(item["enabled"] for item in result["positiveEndpoints"])
    enabled_controls = sum(item["enabled"] for item in result["controlEndpoints"])
    if enabled_positive < 1:
        raise ValueError("Необходимо включить хотя бы один разрешённый адрес")
    if enabled_controls < result["controlFailureThreshold"]:
        raise ValueError("Включено недостаточно контрольных адресов для выбранного порога подтверждения")
    return result


def load_whitelist_monitor_settings(app_dir):
    defaults = default_whitelist_monitor_settings()
    saved = read_json_file(whitelist_monitor_settings_path(app_dir), {})
    merged = dict(defaults)
    for key in (
        "enabled",
        "yandexRelayEnabled",
        "actionMode",
        "intervalSeconds",
        "confirmationThreshold",
        "recoveryThreshold",
        "controlFailureThreshold",
        "timeoutMs",
        "proxyGroup",
        "positiveEndpoints",
        "controlEndpoints",
    ):
        if key in saved:
            merged[key] = saved[key]
    try:
        return validate_whitelist_monitor_settings(merged)
    except (TypeError, ValueError):
        return defaults


def save_whitelist_monitor_settings(app_dir, settings):
    write_json_atomic(whitelist_monitor_settings_path(app_dir), settings)


def default_whitelist_monitor_runtime():
    return {
        "state": "idle",
        "message": "Проверка ещё не выполнялась",
        "checkedAt": None,
        "consecutiveSuspicions": 0,
        "consecutiveInconclusive": 0,
        "consecutiveNormals": 0,
        "evidenceState": "none",
        "accessMode": "unknown",
        "positiveDirectSuccesses": 0,
        "controlDirectFailures": 0,
        "controlProxyRecoveries": 0,
        "controlYandexRecoveries": 0,
        "fallbackActive": False,
        "automaticActionPending": "",
        "lastConfigAction": "",
        "lastConfigActionAt": None,
        "lastConfigActionOk": None,
        "lastConfigActionMessage": "",
        "lastConfigRevision": "",
        "lastProxyGroupHealth": {},
        "endpoints": {},
    }


def load_whitelist_monitor_runtime(app_dir, settings=None):
    defaults = default_whitelist_monitor_runtime()
    saved = read_json_file(whitelist_monitor_runtime_path(app_dir), {})
    runtime = dict(defaults)
    for field in defaults:
        if field in saved:
            runtime[field] = saved[field]
    if not isinstance(runtime.get("endpoints"), dict):
        runtime["endpoints"] = {}
    if not isinstance(runtime.get("lastProxyGroupHealth"), dict):
        runtime["lastProxyGroupHealth"] = {}

    config = settings or load_whitelist_monitor_settings(app_dir)
    current_urls = {
        item["id"]: item["url"]
        for item in config["positiveEndpoints"] + config["controlEndpoints"]
    }
    runtime["endpoints"] = {
        endpoint_id: result
        for endpoint_id, result in runtime["endpoints"].items()
        if endpoint_id in current_urls
        and isinstance(result, dict)
        and result.get("url") == current_urls[endpoint_id]
    }
    return runtime


def save_whitelist_monitor_runtime(app_dir, runtime):
    write_json_atomic(whitelist_monitor_runtime_path(app_dir), runtime)


def read_whitelist_monitor_events(app_dir, limit=WHITELIST_MONITOR_EVENT_LIMIT):
    path = whitelist_monitor_log_path(app_dir)
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []

    events = []
    for line in lines[-max(1, int(limit)):]:
        try:
            event = json.loads(line)
        except (TypeError, ValueError):
            continue
        if isinstance(event, dict):
            events.append(event)
    return events


def append_whitelist_monitor_event(app_dir, event_type, message, **details):
    path = whitelist_monitor_log_path(app_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    event = {
        "at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "timestamp": int(time.time()),
        "type": event_type,
        "message": message,
    }
    event.update(details)
    with path.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")

    try:
        if path.stat().st_size > WHITELIST_MONITOR_LOG_MAX_BYTES:
            lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
            path.write_text(
                "\n".join(lines[-WHITELIST_MONITOR_EVENT_LIMIT:]) + "\n",
                encoding="utf-8",
            )
    except OSError:
        pass


def snapshot_whitelist_monitor_job():
    with whitelist_monitor_state_lock:
        return dict(whitelist_monitor_job_state)


def get_whitelist_monitor_status(app_dir):
    config = load_whitelist_monitor_settings(app_dir)
    runtime = load_whitelist_monitor_runtime(app_dir, config)
    runtime["fallbackActive"] = has_whitelist_fallback_config(
        read_config_text(get_config_path(app_dir))
    )
    return {
        "ok": True,
        "config": config,
        "runtime": runtime,
        "domainList": get_whitelist_domain_list_status(app_dir),
        "events": read_whitelist_monitor_events(app_dir),
        "job": snapshot_whitelist_monitor_job(),
    }


def probe_whitelist_monitor_endpoint(app_dir, route, endpoint, timeout_ms):
    encoded_route = urllib.parse.quote(str(route), safe="")
    query = urllib.parse.urlencode(
        {
            "url": endpoint["url"],
            "timeout": timeout_ms,
            "expected": 200,
        }
    )
    try:
        data = mihomo_api_request(
            app_dir,
            f"/proxies/{encoded_route}/delay?{query}",
            timeout=max(2, int(timeout_ms / 1000) + 2),
        )
        delay = data.get("delay") if isinstance(data, dict) else None
        if isinstance(delay, bool) or not isinstance(delay, (int, float)) or delay < 0:
            raise RuntimeError("Mihomo не вернул корректный результат измерения задержки")
        return {"ok": True, "delay": int(delay), "message": ""}
    except Exception as error:
        return {"ok": False, "delay": None, "message": str(error)}


def run_whitelist_probe_batch(app_dir, route, endpoints, timeout_ms):
    results = {}
    if not endpoints:
        return results
    with ThreadPoolExecutor(max_workers=min(3, len(endpoints))) as executor:
        futures = {
            endpoint["id"]: executor.submit(
                probe_whitelist_monitor_endpoint,
                app_dir,
                route,
                endpoint,
                timeout_ms,
            )
            for endpoint in endpoints
        }
        for endpoint_id, future in futures.items():
            try:
                results[endpoint_id] = future.result()
            except Exception as error:
                results[endpoint_id] = {"ok": False, "delay": None, "message": str(error)}
    return results


def refresh_whitelist_proxy_group_health(app_dir, group, timeout_ms):
    group_name = str(group or "").strip()
    result = {
        "ok": False,
        "group": group_name,
        "healthCheckTriggered": False,
        "stateRead": False,
        "now": "",
        "direct": False,
        "message": "",
    }
    if not group_name:
        result["message"] = "Не указана прокси-группа для проверки"
        return result

    encoded_group = urllib.parse.quote(group_name, safe="")
    timeout = max(10, min(60, int(timeout_ms / 1000) + 10))
    errors = []
    try:
        mihomo_api_request(
            app_dir,
            f"/providers/proxies/{encoded_group}/healthcheck",
            timeout=timeout,
        )
        result["healthCheckTriggered"] = True
    except Exception as error:
        errors.append(str(error))

    try:
        current = mihomo_api_request(
            app_dir,
            f"/proxies/{encoded_group}",
            timeout=5,
        )
        if not isinstance(current, dict):
            raise RuntimeError("Mihomo вернул некорректное состояние прокси-группы")
        now = str(current.get("now") or "").strip()
        result.update(
            {
                "stateRead": True,
                "now": now,
                "direct": now.casefold() == "direct",
            }
        )
    except Exception as error:
        errors.append(str(error))

    result["ok"] = result["healthCheckTriggered"] and result["stateRead"]
    if errors:
        result["message"] = "; ".join(dict.fromkeys(errors))
    elif result["direct"]:
        result["message"] = "Проверка завершена, группа использует DIRECT"
    elif result["now"]:
        result["message"] = f"Проверка завершена, выбран маршрут {result['now']}"
    else:
        result["message"] = "Проверка завершена, выбранный маршрут не указан"
    return result


def build_whitelist_yandex_relay_endpoint(endpoint):
    relay_endpoint = dict(endpoint)
    relay_endpoint["url"] = (
        f"{WHITELIST_MONITOR_YANDEX_RELAY_URL}?"
        + urllib.parse.urlencode({"url": endpoint["url"], "lang": "de-de"})
    )
    return relay_endpoint


def split_whitelist_config_lines(text):
    value = str(text or "")
    newline = "\r\n" if "\r\n" in value else "\n"
    return value.splitlines(), newline, value.endswith(("\n", "\r"))


def join_whitelist_config_lines(lines, newline, trailing_newline):
    result = newline.join(lines)
    return result + newline if trailing_newline and lines else result


def find_whitelist_rules_section(lines):
    for start, line in enumerate(lines):
        cleaned = line.split("#", 1)[0].rstrip()
        match = re.match(r"^rules\s*:\s*(\[\s*\])?\s*$", cleaned)
        if not match:
            continue
        end = len(lines)
        for index in range(start + 1, len(lines)):
            candidate = lines[index]
            stripped = candidate.strip()
            if not stripped or stripped.startswith("#"):
                continue
            if len(candidate) == len(candidate.lstrip(" ")):
                end = index
                break
        item_indent = "  "
        for candidate in lines[start + 1:end]:
            item_match = re.match(r"^(\s+)-\s*", candidate)
            if item_match:
                item_indent = item_match.group(1)
                break
        return {
            "start": start,
            "end": end,
            "inlineEmpty": bool(match.group(1)),
            "itemIndent": item_indent,
        }
    return None


def parse_whitelist_rule_line(line):
    match = re.match(r"^\s*-\s*(.+?)\s*$", line)
    if not match:
        return []
    value = match.group(1).split("#", 1)[0].strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
        value = value[1:-1].strip()
    return [part.strip() for part in value.split(",")]


def is_whitelist_fallback_safety_rule(parts):
    if len(parts) < 3 or parts[2].upper() != "DIRECT":
        return False
    rule_type = parts[0].upper()
    value = parts[1].strip().lower().lstrip(".")
    if rule_type == "DOMAIN":
        return True
    if rule_type == "DOMAIN-SUFFIX":
        return "." in value
    if rule_type in {"IP-CIDR", "IP-CIDR6", "SRC-IP-CIDR"}:
        return bool(
            re.match(
                r"^(10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|::1/|f[cd][0-9a-f]{2}:|fe80:)",
                value,
                re.IGNORECASE,
            )
        )
    if rule_type in {"GEOIP", "GEOSITE"}:
        return value in {"lan", "private"}
    if rule_type == "RULE-SET":
        return bool(re.search(r"(^|[-_])(lan|local|private)([-_]|$)", value, re.IGNORECASE))
    return False


def has_whitelist_fallback_config(text):
    lines, _, _ = split_whitelist_config_lines(text)
    section = find_whitelist_rules_section(lines)
    if not section:
        return False
    for line in lines[section["start"] + 1:section["end"]]:
        if WHITELIST_FALLBACK_MARKER not in line.lower():
            continue
        parts = parse_whitelist_rule_line(line)
        if parts and parts[0].upper() == "MATCH":
            return True
    return False


def get_whitelist_allowed_hosts(settings):
    hosts = []
    for endpoint in settings["positiveEndpoints"]:
        if not endpoint["enabled"]:
            continue
        host = (urllib.parse.urlsplit(endpoint["url"]).hostname or "").lower().rstrip(".")
        if host and host not in hosts:
            hosts.append(host)
    return hosts


def prepare_whitelist_fallback_text(text, settings, allowed_hosts=None):
    if has_whitelist_fallback_config(text):
        return text
    source_hosts = (
        get_whitelist_allowed_hosts(settings)
        if allowed_hosts is None
        else allowed_hosts
    )
    hosts = list(dict.fromkeys(source_hosts))
    if not hosts:
        raise ValueError("Нет включённых адресов белого списка")
    proxy_group = str(settings["proxyGroup"]).strip()
    if not proxy_group or any(character in proxy_group for character in ",#\r\n"):
        raise ValueError("Имя прокси-группы нельзя безопасно записать в правило")

    lines, newline, trailing_newline = split_whitelist_config_lines(text)
    section = find_whitelist_rules_section(lines)
    if not section:
        if any(re.match(r"^rules\s*:", line.split("#", 1)[0].rstrip()) for line in lines):
            raise ValueError("Формат раздела rules не поддерживается")
        lines.append(f"rules: # {WHITELIST_FALLBACK_MARKER} created-rules-section")
        section = {
            "start": len(lines) - 1,
            "end": len(lines),
            "inlineEmpty": False,
            "itemIndent": "  ",
        }
    elif section["inlineEmpty"]:
        if "#" in lines[section["start"]]:
            raise ValueError("Пустой раздел rules в одну строку с комментарием не поддерживается")
        lines[section["start"]] = f"rules: # {WHITELIST_FALLBACK_MARKER} expanded-empty-rules"
        section["end"] = section["start"] + 1

    insert_at = section["end"]
    for index in range(section["start"] + 1, section["end"]):
        parts = parse_whitelist_rule_line(lines[index])
        if parts and not is_whitelist_fallback_safety_rule(parts):
            insert_at = index
            break

    indent = section["itemIndent"]
    generated = [
        f"{indent}- DOMAIN-SUFFIX,{host},DIRECT # {WHITELIST_FALLBACK_MARKER} direct {host}"
        for host in hosts
    ]
    generated.append(
        f"{indent}- MATCH,{proxy_group} # {WHITELIST_FALLBACK_MARKER} catch-all"
    )
    lines[insert_at:insert_at] = generated
    return join_whitelist_config_lines(lines, newline, trailing_newline)


def remove_whitelist_fallback_text(text):
    lines, newline, trailing_newline = split_whitelist_config_lines(text)
    section = find_whitelist_rules_section(lines)
    if not section:
        return text
    start = section["start"]
    header = lines[start]
    header_created = f"{WHITELIST_FALLBACK_MARKER} created-rules-section" in header.lower()
    header_expanded = f"{WHITELIST_FALLBACK_MARKER} expanded-empty-rules" in header.lower()
    kept = [
        line
        for line in lines[start + 1:section["end"]]
        if WHITELIST_FALLBACK_MARKER not in line.lower()
    ]
    if len(kept) == section["end"] - start - 1 and not header_created and not header_expanded:
        return text
    has_rules = any(parse_whitelist_rule_line(line) for line in kept)
    if header_created and not has_rules:
        replacement = kept
    else:
        if header_expanded and not has_rules:
            restored_header = "rules: []"
        elif header_created or header_expanded:
            restored_header = "rules:"
        else:
            restored_header = header
        replacement = [restored_header, *kept]
    lines[start:section["end"]] = replacement
    return join_whitelist_config_lines(lines, newline, trailing_newline)


def classify_whitelist_monitor_results(settings, runtime, positive_results, control_results):
    positive_successes = sum(result.get("ok") is True for result in positive_results.values())
    direct_failures = [
        endpoint_id
        for endpoint_id, result in control_results.items()
        if result.get("direct", {}).get("ok") is not True
    ]
    proxy_recoveries = sum(
        isinstance(result.get("proxy"), dict) and result["proxy"].get("ok") is True
        for endpoint_id, result in control_results.items()
        if endpoint_id in direct_failures
    )
    yandex_recoveries = sum(
        isinstance(result.get("yandex"), dict) and result["yandex"].get("ok") is True
        for endpoint_id, result in control_results.items()
        if endpoint_id in direct_failures
    )
    recovered_controls = sum(
        (
            isinstance(result.get("proxy"), dict)
            and result["proxy"].get("ok") is True
        )
        or (
            isinstance(result.get("yandex"), dict)
            and result["yandex"].get("ok") is True
        )
        for endpoint_id, result in control_results.items()
        if endpoint_id in direct_failures
    )
    previous_suspicions = int(runtime.get("consecutiveSuspicions") or 0)
    previous_inconclusive = int(runtime.get("consecutiveInconclusive") or 0)
    previous_normals = int(runtime.get("consecutiveNormals") or 0)
    confirmation_threshold = settings["confirmationThreshold"]
    recovery_threshold = settings["recoveryThreshold"]
    failure_threshold = settings["controlFailureThreshold"]
    inconclusive = 0
    normals = 0
    evidence_state = "none"
    access_mode = "unknown"

    def retain_previous_confirmation(fallback_message):
        next_inconclusive = previous_inconclusive + 1
        if runtime.get("state") == "confirmed" and next_inconclusive < confirmation_threshold:
            return {
                "state": "confirmed",
                "message": (
                    "Ранее подтверждены признаки белых списков. "
                    "Текущая проверка неубедительна"
                ),
                "consecutive": max(previous_suspicions, confirmation_threshold),
                "inconclusive": next_inconclusive,
                "evidence": "previous",
                "access": "unavailable",
            }
        return {
            "state": "unknown",
            "message": fallback_message,
            "consecutive": 0,
            "inconclusive": next_inconclusive,
            "evidence": "none",
            "access": "unavailable",
        }

    if positive_successes < 1:
        retained = retain_previous_confirmation(
            "Не подтверждена прямая доступность разрешённых ресурсов"
        )
        state = retained["state"]
        message = retained["message"]
        consecutive = retained["consecutive"]
        inconclusive = retained["inconclusive"]
        evidence_state = retained["evidence"]
        access_mode = retained["access"]
    elif len(direct_failures) >= failure_threshold:
        if recovered_controls >= failure_threshold:
            consecutive = previous_suspicions + 1
            evidence_state = "current"
            if proxy_recoveries >= failure_threshold:
                access_mode = "proxy"
                access_message = "Контрольные ресурсы подтверждены через PROXY"
            elif yandex_recoveries >= failure_threshold and proxy_recoveries == 0:
                access_mode = "yandex-only"
                access_message = "Контрольные ресурсы доступны только через Яндекс"
            else:
                access_mode = "mixed"
                access_message = "Контрольные ресурсы восстановлены через PROXY и Яндекс"
            if consecutive >= confirmation_threshold:
                state = "confirmed"
                message = f"Вероятно, оператор включил режим белых списков. {access_message}"
            else:
                state = "suspected"
                message = (
                    "Наблюдается признак белых списков "
                    f"({consecutive}/{confirmation_threshold}). {access_message}"
                )
        else:
            retained = retain_previous_confirmation(
                "Сбой контрольных адресов не подтверждён через PROXY или Яндекс"
            )
            state = retained["state"]
            message = retained["message"]
            consecutive = retained["consecutive"]
            inconclusive = retained["inconclusive"]
            evidence_state = retained["evidence"]
            access_mode = retained["access"]
    else:
        recovering = runtime.get("state") == "confirmed" or bool(runtime.get("fallbackActive"))
        normals = previous_normals + 1 if recovering else recovery_threshold
        access_mode = "direct"
        if recovering and normals < recovery_threshold:
            state = "confirmed"
            message = (
                "Прямой доступ восстанавливается, ожидается подтверждение "
                f"({normals}/{recovery_threshold})"
            )
            consecutive = max(previous_suspicions, confirmation_threshold)
            evidence_state = "previous"
        else:
            state = "normal"
            message = "Признаки режима белых списков не обнаружены"
            consecutive = 0

    return {
        "state": state,
        "message": message,
        "consecutiveSuspicions": consecutive,
        "consecutiveInconclusive": inconclusive,
        "consecutiveNormals": normals,
        "evidenceState": evidence_state,
        "accessMode": access_mode,
        "positiveDirectSuccesses": positive_successes,
        "controlDirectFailures": len(direct_failures),
        "controlProxyRecoveries": proxy_recoveries,
        "controlYandexRecoveries": yandex_recoveries,
    }


def reconcile_automatic_whitelist_config(app_dir, settings, runtime, now=None):
    config_path = get_config_path(app_dir)
    current_text = read_config_text(config_path)
    active = has_whitelist_fallback_config(current_text)
    runtime["fallbackActive"] = active
    runtime["automaticActionPending"] = ""
    if settings["actionMode"] != "automatic":
        return None

    proxy_ready = runtime["controlProxyRecoveries"] >= settings["controlFailureThreshold"]
    action = ""
    if (
        not active
        and runtime["state"] == "confirmed"
        and runtime["evidenceState"] == "current"
        and proxy_ready
    ):
        action = "activate"
    elif active and runtime["state"] == "normal":
        action = "restore"
    if not action:
        return None

    checked_now = int(time.time() if now is None else now)
    previous_action_at = runtime.get("lastConfigActionAt")
    if (
        isinstance(previous_action_at, (int, float))
        and checked_now - int(previous_action_at) < WHITELIST_AUTO_ACTION_COOLDOWN_SECONDS
    ):
        runtime["automaticActionPending"] = action
        return None

    proxy_group_health = None
    try:
        allowed_hosts = get_whitelist_routing_hosts(app_dir, settings) if action == "activate" else None
        next_text = (
            prepare_whitelist_fallback_text(
                current_text,
                settings,
                allowed_hosts,
            )
            if action == "activate"
            else remove_whitelist_fallback_text(current_text)
        )
        if next_text == current_text:
            return None
        result = save_whitelist_config_with_dns(app_dir, current_text, next_text, allowed_hosts)
        action_ok = bool(result.get("ok") and result.get("applied"))
        if action == "activate" and action_ok:
            try:
                proxy_group_health = refresh_whitelist_proxy_group_health(
                    app_dir,
                    settings["proxyGroup"],
                    settings["timeoutMs"],
                )
            except Exception as error:
                proxy_group_health = {
                    "ok": False,
                    "group": settings["proxyGroup"],
                    "now": "",
                    "direct": False,
                    "message": str(error),
                }
            result["proxyGroupHealth"] = proxy_group_health
        message = (
            "Временная маршрутизация автоматически применена"
            if action == "activate" and action_ok
            else "Исходная маршрутизация автоматически восстановлена"
            if action_ok
            else str(result.get("message") or "Не удалось автоматически изменить конфигурацию")
        )
    except Exception as error:
        result = {"ok": False, "message": str(error)}
        action_ok = False
        message = str(error)

    applied_text = read_config_text(config_path)
    runtime.update(
        {
            "fallbackActive": has_whitelist_fallback_config(applied_text),
            "automaticActionPending": "" if action_ok else action,
            "lastConfigAction": action,
            "lastConfigActionAt": checked_now,
            "lastConfigActionOk": action_ok,
            "lastConfigActionMessage": message,
            "lastConfigRevision": config_revision(applied_text),
        }
    )
    if proxy_group_health is not None:
        runtime["lastProxyGroupHealth"] = proxy_group_health
    return {
        "action": action,
        "ok": action_ok,
        "message": message,
        "result": result,
        "proxyGroupHealth": proxy_group_health,
    }


def run_whitelist_monitor_cycle(app_dir):
    with whitelist_monitor_lock:
        settings = load_whitelist_monitor_settings(app_dir)
        runtime = load_whitelist_monitor_runtime(app_dir, settings)
        runtime["fallbackActive"] = has_whitelist_fallback_config(
            read_config_text(get_config_path(app_dir))
        )
        if not settings["enabled"]:
            return runtime

        positive_endpoints = [item for item in settings["positiveEndpoints"] if item["enabled"]]
        control_endpoints = [item for item in settings["controlEndpoints"] if item["enabled"]]
        positive_results = run_whitelist_probe_batch(
            app_dir,
            "DIRECT",
            positive_endpoints,
            settings["timeoutMs"],
        )
        direct_controls = run_whitelist_probe_batch(
            app_dir,
            "DIRECT",
            control_endpoints,
            settings["timeoutMs"],
        )
        failed_controls = [
            item
            for item in control_endpoints
            if direct_controls.get(item["id"], {}).get("ok") is not True
        ]
        proxy_controls = {}
        if (
            sum(result.get("ok") is True for result in positive_results.values()) >= 1
            and len(failed_controls) >= settings["controlFailureThreshold"]
        ):
            proxy_controls = run_whitelist_probe_batch(
                app_dir,
                settings["proxyGroup"],
                failed_controls,
                settings["timeoutMs"],
            )

        yandex_controls = {}
        proxy_recovery_count = sum(
            proxy_controls.get(item["id"], {}).get("ok") is True
            for item in failed_controls
        )
        if (
            settings["yandexRelayEnabled"]
            and sum(result.get("ok") is True for result in positive_results.values()) >= 1
            and len(failed_controls) >= settings["controlFailureThreshold"]
            and proxy_recovery_count < settings["controlFailureThreshold"]
        ):
            unrecovered_controls = [
                build_whitelist_yandex_relay_endpoint(item)
                for item in failed_controls
                if proxy_controls.get(item["id"], {}).get("ok") is not True
            ]
            yandex_controls = run_whitelist_probe_batch(
                app_dir,
                "DIRECT",
                unrecovered_controls,
                settings["timeoutMs"],
            )

        checked_at = int(time.time())
        endpoint_runtime = {}
        for item in positive_endpoints:
            endpoint_runtime[item["id"]] = {
                "url": item["url"],
                "kind": "positive",
                "checkedAt": checked_at,
                "direct": positive_results.get(item["id"]),
                "proxy": None,
                "yandex": None,
            }
        control_results = {}
        for item in control_endpoints:
            result = {
                "direct": direct_controls.get(item["id"]),
                "proxy": proxy_controls.get(item["id"]),
                "yandex": yandex_controls.get(item["id"]),
            }
            control_results[item["id"]] = result
            endpoint_runtime[item["id"]] = {
                "url": item["url"],
                "kind": "control",
                "checkedAt": checked_at,
                **result,
            }

        previous_state = runtime.get("state")
        previous_access_mode = runtime.get("accessMode")
        previous_evidence_state = runtime.get("evidenceState")
        classification = classify_whitelist_monitor_results(
            settings,
            runtime,
            positive_results,
            control_results,
        )
        runtime.update(classification)
        runtime["checkedAt"] = checked_at
        runtime["endpoints"] = endpoint_runtime
        automatic_action = reconcile_automatic_whitelist_config(
            app_dir,
            settings,
            runtime,
            now=checked_at,
        )
        save_whitelist_monitor_runtime(app_dir, runtime)

        if (
            previous_state != runtime["state"]
            or previous_access_mode != runtime["accessMode"]
            or previous_evidence_state != runtime["evidenceState"]
        ):
            append_whitelist_monitor_event(
                app_dir,
                runtime["state"],
                runtime["message"],
                positiveDirectSuccesses=runtime["positiveDirectSuccesses"],
                controlDirectFailures=runtime["controlDirectFailures"],
                controlProxyRecoveries=runtime["controlProxyRecoveries"],
                controlYandexRecoveries=runtime["controlYandexRecoveries"],
                consecutiveSuspicions=runtime["consecutiveSuspicions"],
                consecutiveInconclusive=runtime["consecutiveInconclusive"],
                consecutiveNormals=runtime["consecutiveNormals"],
                evidenceState=runtime["evidenceState"],
                accessMode=runtime["accessMode"],
            )
        if automatic_action:
            append_whitelist_monitor_event(
                app_dir,
                (
                    f"config_{automatic_action['action']}d"
                    if automatic_action["ok"]
                    else "config_failed"
                ),
                automatic_action["message"],
                action=automatic_action["action"],
                fallbackActive=runtime["fallbackActive"],
                proxyGroupHealth=automatic_action.get("proxyGroupHealth"),
            )
        return runtime


def run_whitelist_monitor_job(app_dir):
    try:
        run_whitelist_monitor_cycle(app_dir)
    finally:
        with whitelist_monitor_state_lock:
            whitelist_monitor_job_state.update(
                {
                    "running": False,
                    "finishedAt": int(time.time()),
                }
            )


def start_whitelist_monitor_check(app_dir):
    settings = load_whitelist_monitor_settings(app_dir)
    if not settings["enabled"]:
        return {
            "ok": False,
            "disabled": True,
            "message": "Наблюдение за белыми списками выключено",
            "job": snapshot_whitelist_monitor_job(),
        }
    with whitelist_monitor_state_lock:
        if whitelist_monitor_job_state["running"]:
            return {
                "ok": False,
                "message": "Проверка белых списков уже выполняется",
                "job": dict(whitelist_monitor_job_state),
            }
        whitelist_monitor_job_state.update(
            {
                "running": True,
                "startedAt": int(time.time()),
                "finishedAt": None,
            }
        )
    thread = threading.Thread(
        target=run_whitelist_monitor_job,
        args=(Path(app_dir),),
        daemon=True,
    )
    thread.start()
    return {"ok": True, "job": snapshot_whitelist_monitor_job()}


def whitelist_monitor_worker(app_dir):
    while True:
        time.sleep(5)
        settings = load_whitelist_monitor_settings(app_dir)
        if not settings["enabled"] or snapshot_whitelist_monitor_job()["running"]:
            continue
        runtime = load_whitelist_monitor_runtime(app_dir, settings)
        checked_at = runtime.get("checkedAt")
        now = int(time.time())
        if not isinstance(checked_at, (int, float)) or now - int(checked_at) >= settings["intervalSeconds"]:
            start_whitelist_monitor_check(app_dir)


def run_whitelist_domain_list_job(app_dir):
    try:
        refresh_whitelist_domain_list(app_dir)
    finally:
        with whitelist_domain_list_state_lock:
            whitelist_domain_list_job_state.update(
                {
                    "running": False,
                    "finishedAt": int(time.time()),
                }
            )


def start_whitelist_domain_list_refresh(app_dir):
    with whitelist_domain_list_state_lock:
        if whitelist_domain_list_job_state["running"]:
            return False
        whitelist_domain_list_job_state.update(
            {
                "running": True,
                "startedAt": int(time.time()),
                "finishedAt": None,
            }
        )
    thread = threading.Thread(
        target=run_whitelist_domain_list_job,
        args=(Path(app_dir),),
        daemon=True,
    )
    thread.start()
    return True


def whitelist_domain_list_worker(app_dir):
    while True:
        time.sleep(5)
        if snapshot_whitelist_domain_list_job()["running"]:
            continue
        now = int(time.time())
        runtime = load_whitelist_domain_list_runtime(app_dir)
        snapshot = load_whitelist_domain_list_snapshot(app_dir)
        updated_at = snapshot.get("updatedAt") if snapshot else None
        last_attempt_at = runtime.get("lastAttemptAt")
        if (
            isinstance(updated_at, (int, float))
            and now - int(updated_at) < WHITELIST_DOMAIN_REFRESH_SECONDS
        ):
            continue
        if (
            isinstance(last_attempt_at, (int, float))
            and now - int(last_attempt_at) < WHITELIST_DOMAIN_RETRY_SECONDS
        ):
            continue
        start_whitelist_domain_list_refresh(app_dir)


def initialize_whitelist_monitor(app_dir):
    monitor_thread = threading.Thread(
        target=whitelist_monitor_worker,
        args=(Path(app_dir),),
        daemon=True,
    )
    domain_list_thread = threading.Thread(
        target=whitelist_domain_list_worker,
        args=(Path(app_dir),),
        daemon=True,
    )
    monitor_thread.start()
    domain_list_thread.start()


def dns_protection_runtime_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_DNS_RUNTIME_PATH", str(Path(app_dir) / "dns-protection.json")))


def dns_operation_path(app_dir):
    return Path(app_dir) / "dns-operation.json"


def get_dns_operation(app_dir, operation_id=""):
    operation = read_json_file(dns_operation_path(app_dir), {})
    return operation if operation.get("id") and (not operation_id or operation.get("id") == operation_id) else None


def run_dns_protection_operation(app_dir, request_data):
    operation_id = request_data.get("operationId", "")
    if not operation_id:
        return apply_dns_protection_action(app_dir, request_data)
    fingerprint = config_revision(json.dumps(request_data, sort_keys=True))
    with dns_operation_lock:
        previous = get_dns_operation(app_dir)
        if previous and previous["id"] == operation_id:
            if previous.get("fingerprint") != fingerprint:
                return {"ok": False, "stage": "conflict", "message": "Этот идентификатор уже использован для другой операции DNS"}
            return previous.get("body") or {"ok": True, "pending": True, "operationId": operation_id}
        if previous and previous.get("running"):
            return {"ok": False, "stage": "conflict", "message": "Предыдущая операция DNS ещё выполняется"}
        operation = {"id": operation_id, "fingerprint": fingerprint, "action": request_data["action"],
                     "running": True, "startedAt": int(time.time())}
        write_json_atomic(dns_operation_path(app_dir), operation)
    try:
        result = apply_dns_protection_action(app_dir, request_data)
    except Exception as error:
        result = {"ok": False, "stage": "apply", "uncertain": True,
                  "message": f"Операция DNS прервана; проверьте текущее состояние: {str(error)[:300]}"}
    with dns_operation_lock:
        write_json_atomic(dns_operation_path(app_dir),
                          {**operation, "running": False, "finishedAt": int(time.time()), "body": result})
    return result


def dns_protection_log_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_DNS_LOG_PATH", str(Path(app_dir) / "dns-protection.jsonl")))


def default_dns_protection_runtime():
    return {
        "requestedMode": "system",
        "profile": "resilient",
        "proxyGroup": "PROXY",
        "upstreams": list(DNS_PROTECTION_UPSTREAMS),
        "whitelistDns": False,
        "whitelistDnsHash": "",
        "whitelistDnsCount": 0,
        "managedRevision": "",
        "managedBlockRevision": "",
        "fallbackPending": False,
        "ipv6": False,
        "lanInterfaces": [],
        "addresses": {"ipv4": [], "ipv6": []},
        "updatedAt": None,
    }


def load_dns_protection_runtime(app_dir):
    defaults = default_dns_protection_runtime()
    saved = read_json_file(dns_protection_runtime_path(app_dir), {})
    if not isinstance(saved, dict):
        return defaults
    runtime = {key: saved.get(key, value) for key, value in defaults.items()}
    if runtime["requestedMode"] not in {"system", "test", "active"}:
        runtime["requestedMode"] = "system"
    if runtime["profile"] not in {"resilient", "strict"}:
        runtime["profile"] = "resilient"
    runtime["fallbackPending"] = runtime.get("fallbackPending") is True
    runtime["whitelistDns"] = runtime.get("whitelistDns") is True
    if not isinstance(runtime.get("lanInterfaces"), list):
        runtime["lanInterfaces"] = []
    if not isinstance(runtime.get("addresses"), dict):
        runtime["addresses"] = {"ipv4": [], "ipv6": []}
    for family in ("ipv4", "ipv6"):
        values = runtime["addresses"].get(family)
        runtime["addresses"][family] = values if isinstance(values, list) else []
    return runtime


def save_dns_protection_runtime(app_dir, runtime):
    write_json_atomic(dns_protection_runtime_path(app_dir), runtime)


def append_dns_protection_event(app_dir, event_type, message, **details):
    event = {
        "timestamp": int(time.time()),
        "at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "type": str(event_type),
        "message": str(message)[:500],
        **details,
    }
    path = dns_protection_log_path(app_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
        if len(lines) > DNS_PROTECTION_EVENT_LIMIT:
            path.write_text(
                "\n".join(lines[-DNS_PROTECTION_EVENT_LIMIT:]) + "\n",
                encoding="utf-8",
            )
    except OSError:
        pass
    return event


def read_dns_protection_events(app_dir, limit=20):
    try:
        lines = dns_protection_log_path(app_dir).read_text(
            encoding="utf-8", errors="replace"
        ).splitlines()
    except OSError:
        return []
    events = []
    for line in lines[-max(1, min(DNS_PROTECTION_EVENT_LIMIT, int(limit))):]:
        try:
            event = json.loads(line)
        except (TypeError, ValueError):
            continue
        if isinstance(event, dict):
            events.append(event)
    return events


def validate_dns_protection_upstreams(value):
    if not isinstance(value, list) or not 1 <= len(value) <= 4:
        raise ValueError("Укажите от 1 до 4 защищённых DNS-серверов в поле upstreams")
    normalized = []
    for item in value:
        if not isinstance(item, str) or not item or len(item) > 2048 or any(char.isspace() or ord(char) < 32 or ord(char) == 127 for char in item):
            raise ValueError("Каждый DNS-сервер должен содержать адрес https:// или tls:// без пробелов")
        try:
            parsed = urllib.parse.urlsplit(item)
            port = parsed.port
            hostname = parsed.hostname
        except ValueError as error:
            raise ValueError("Некорректный адрес защищённого DNS-сервера") from error
        if (parsed.scheme not in {"https", "tls"} or not hostname or not parsed.netloc
                or parsed.username is not None or parsed.password is not None or "#" in item
                or "\\" in item or "%" in parsed.netloc or parsed.netloc.endswith(":")
                or (port is not None and not 1 <= port <= 65535)):
            raise ValueError("Разрешены только адреса https:// и tls:// без учётных данных и параметров после #")
        try:
            ipaddress.ip_address(hostname)
        except ValueError:
            if not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?", hostname):
                raise ValueError("Некорректное имя защищённого DNS-сервера")
        if parsed.scheme == "tls" and (parsed.path or parsed.query or "?" in item):
            raise ValueError("Адрес DNS-over-TLS не должен содержать путь или параметры запроса")
        unsafe_parameters = {"skip-cert-verify", "insecure", "allowinsecure", "allow-insecure", "proxy", "interface", "dialer-proxy"}
        if any(key.casefold().replace("_", "-") in unsafe_parameters
               for key, _ in urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)):
            raise ValueError("Параметры обхода DNS-маршрута и отключения проверки TLS запрещены")
        canonical = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc.casefold(), parsed.path, parsed.query, ""))
        if canonical in normalized:
            raise ValueError("Список upstreams должен содержать уникальные DNS-серверы")
        normalized.append(canonical)
    return normalized


def dns_protection_request_upstreams(app_dir, request_data):
    selected = request_data.get("upstreams")
    return validate_dns_protection_upstreams(
        load_dns_protection_runtime(app_dir)["upstreams"] if selected is None else selected
    )


def dns_protection_upstreams_need_test(runtime, request_data, upstreams):
    return (upstreams != runtime["upstreams"]
            or (request_data.get("upstreams") is not None and runtime["requestedMode"] not in {"test", "active"}))


def validate_dns_protection_request(payload, require_action=False):
    if not isinstance(payload, dict):
        raise TypeError("Запрос должен быть объектом")
    allowed = {
        "action",
        "profile",
        "proxyGroup",
        "upstreams",
        "whitelistDns",
        "lanInterfaces",
        "confirmations",
        "expectedRevision",
        "revision",
        "operationId",
    }
    if set(payload) - allowed:
        raise ValueError("Неизвестное поле в запросе настройки DNS")

    action = str(payload.get("action") or "").strip().casefold()
    if require_action and action not in {"test", "activate", "system", "switch"}:
        raise ValueError("Поле action должно иметь значение test, activate, system или switch")
    if not require_action and action:
        raise ValueError("Предварительная проверка не принимает поле action")
    if action == "switch" and set(payload) - {"action", "proxyGroup", "expectedRevision", "operationId"}:
        raise ValueError("Смена DNS-группы принимает только proxyGroup, expectedRevision и operationId")
    operation_id = payload.get("operationId", "")
    if not isinstance(operation_id, str) or (operation_id and not re.fullmatch(r"[A-Za-z0-9_-]{8,64}", operation_id)):
        raise ValueError("Некорректный идентификатор операции DNS")

    profile = str(payload.get("profile") or "resilient").strip().casefold()
    if profile not in {"resilient", "strict"}:
        raise ValueError("Поле profile должно иметь значение resilient или strict")

    proxy_group = str(payload.get("proxyGroup") or "").strip()
    if len(proxy_group) > 128 or any(char in proxy_group for char in "\r\n#&"):
        raise ValueError("Некорректное имя прокси-группы в поле proxyGroup")
    if action == "switch" and not proxy_group:
        raise ValueError("Выберите новую прокси-группу для DNS")
    if not isinstance(payload.get("whitelistDns", False), bool):
        raise ValueError("Поле whitelistDns должно быть логическим значением")
    upstreams = validate_dns_protection_upstreams(payload["upstreams"]) if "upstreams" in payload else None

    lan_interfaces = payload.get("lanInterfaces")
    if "lanInterfaces" in payload and (
        not isinstance(lan_interfaces, list)
        or len(lan_interfaces) > 16
        or any(not isinstance(item, str) or not valid_dns_interface_name(item) for item in lan_interfaces)
        or len(set(lan_interfaces)) != len(lan_interfaces)
    ):
        raise ValueError("Поле lanInterfaces должно содержать не более 16 уникальных имён интерфейсов локальных сетей")

    expected_revision = payload.get("expectedRevision")
    revision_alias = payload.get("revision")
    if expected_revision is not None and revision_alias is not None and expected_revision != revision_alias:
        raise ValueError("Поля ревизии конфигурации не совпадают")
    expected_revision = expected_revision if expected_revision is not None else revision_alias
    if expected_revision is not None and (
        not isinstance(expected_revision, str)
        or not re.fullmatch(r"[0-9a-f]{64}", expected_revision)
    ):
        raise ValueError("Поле expectedRevision должно содержать ревизию конфигурации")
    if require_action and expected_revision is None:
        raise ValueError("Требуется поле expectedRevision с ревизией конфигурации")

    confirmations = payload.get("confirmations", {})
    if not isinstance(confirmations, dict):
        raise TypeError("Поле confirmations должно быть объектом")
    confirmation_keys = {"providerDns", "transitDns", "wanReconnect"}
    if set(confirmations) - confirmation_keys:
        raise ValueError("Неизвестное подтверждение")
    normalized_confirmations = {
        key: confirmations.get(key) is True for key in sorted(confirmation_keys)
    }
    return {
        "action": action,
        "profile": profile,
        "proxyGroup": proxy_group,
        "upstreams": upstreams,
        "whitelistDns": payload.get("whitelistDns", False),
        "lanInterfaces": lan_interfaces,
        "expectedRevision": expected_revision,
        "confirmations": normalized_confirmations,
        "operationId": operation_id,
    }


def dns_protection_managed_range(text):
    lines = str(text or "").splitlines(keepends=True)
    starts = [index for index, line in enumerate(lines) if line.rstrip("\r\n") == DNS_PROTECTION_MARKER_BEGIN]
    ends = [index for index, line in enumerate(lines) if line.rstrip("\r\n") == DNS_PROTECTION_MARKER_END]
    if not starts and not ends:
        return lines, None
    if len(starts) != 1 or len(ends) != 1 or starts[0] >= ends[0]:
        raise ValueError("Нарушены границы DNS-блока, управляемого MihUI")
    return lines, (starts[0], ends[0] + 1)


def has_top_level_dns_config(text, ignore_range=None):
    for index, line in enumerate(str(text or "").splitlines()):
        if ignore_range and ignore_range[0] <= index < ignore_range[1]:
            continue
        if re.match(r"^dns\s*:", strip_yaml_comment(line)):
            return True
    return False


def has_managed_dns_config(text):
    try:
        _, managed_range = dns_protection_managed_range(text)
    except ValueError:
        return False
    return managed_range is not None


def dns_managed_block_revision(text):
    try:
        lines, managed_range = dns_protection_managed_range(text)
    except ValueError:
        return ""
    if not managed_range:
        return ""
    block = "".join(lines[managed_range[0]:managed_range[1]])
    return config_revision(block)


def yaml_single_quote(value):
    return "'" + str(value).replace("'", "''") + "'"


def normalize_dns_whitelist_domains(hosts):
    domains = set()
    for host in hosts:
        try:
            ipaddress.ip_address(host)
            continue  # IP-only control endpoints do not need DNS.
        except ValueError:
            pass
        if "." not in host:
            continue  # Single-label home names retain their existing DNS path.
        domain = normalize_whitelist_domain(host)
        # Never send private zones to a public resolver, even if listed as controls.
        if any(domain == zone or domain.endswith("." + zone)
               for zone in ("lan", "local", "localdomain", "home.arpa")):
            continue
        domains.add(domain)
    if not domains:
        raise ValueError("Нет публичных доменов для DNS белых списков")
    return sorted(domains)


def get_dns_whitelist_domains(app_dir, config_text):
    if has_whitelist_fallback_config(config_text):
        # While temporary routing is active, use its actual DIRECT domains,
        # not a newer downloaded list that has not been applied to routing yet.
        hosts = []
        for line in str(config_text).splitlines():
            parts = parse_whitelist_rule_line(line)
            if (f"# {WHITELIST_FALLBACK_MARKER} direct " in line and parts
                    and len(parts) >= 3 and parts[0] == "DOMAIN-SUFFIX" and parts[2] == "DIRECT"):
                hosts.append(parts[1])
    else:
        try:
            hosts = get_whitelist_routing_hosts(app_dir, load_whitelist_monitor_settings(app_dir))
        except RuntimeError as error:
            raise ValueError("Сначала загрузите список доменов в разделе «Белые списки»") from error
    return normalize_dns_whitelist_domains(hosts)


def dns_whitelist_metadata(domains):
    return {"count": len(domains), "hash": config_revision("\n".join(domains)) if domains else ""}


def effective_dns_proxy_group(config_text, normal_group):
    for line in str(config_text).splitlines():
        if f"# {WHITELIST_FALLBACK_MARKER} catch-all" in line:
            parts = parse_whitelist_rule_line(line)
            if parts and len(parts) == 2 and parts[0] == "MATCH":
                return parts[1]
    return normal_group


def save_whitelist_config_with_dns(app_dir, current_text, next_text, allowed_hosts=None):
    # Called under whitelist_monitor_lock. Do not take dns_protection_lock here:
    # DNS actions acquire it before the whitelist lock. The config lock makes
    # the combined YAML save and ownership-hash update one transition.
    with config_write_lock:
        runtime = load_dns_protection_runtime(app_dir)
        domains = None
        old_group = effective_dns_proxy_group(current_text, runtime["proxyGroup"])
        new_group = effective_dns_proxy_group(next_text, runtime["proxyGroup"])
        route_changed = (runtime["requestedMode"] in {"test", "active"}
                         and has_managed_dns_config(current_text) and old_group != new_group)
        if route_changed:
            if (not runtime["managedBlockRevision"]
                    or dns_managed_block_revision(current_text) != runtime["managedBlockRevision"]):
                raise ValueError("DNS-блок изменён вручную. Повторно проверьте DNS до изменения белых списков")
            groups = get_dns_proxy_groups(app_dir)
            route = check_dns_proxy_route(groups.get("proxies", {}), new_group)
            if not route["ok"]:
                raise ValueError(f"DNS-маршрут {new_group} для нового режима не подтверждён. " + route["message"])
            next_text = prepare_dns_group_switch_text(next_text, old_group, new_group, runtime["upstreams"])
        if allowed_hosts is not None and runtime["whitelistDns"]:
            if (not runtime["managedBlockRevision"]
                    or dns_managed_block_revision(current_text) != runtime["managedBlockRevision"]):
                raise ValueError("DNS-блок изменён вручную. Повторно проверьте DNS до изменения белых списков")
            if next_text.count(DNS_WHITELIST_BEGIN) != 1 or next_text.count(DNS_WHITELIST_END) != 1:
                raise ValueError("Служебный блок DNS белых списков повреждён")
            domains = normalize_dns_whitelist_domains(allowed_hosts)
            start = next_text.index(DNS_WHITELIST_BEGIN)
            end = next_text.index(DNS_WHITELIST_END, start) + len(DNS_WHITELIST_END)
            next_text = next_text[:start] + build_dns_whitelist_policy(domains) + next_text[end:]
        result = save_checked_config(app_dir, next_text, expected_revision=config_revision(current_text))
        if (domains is not None or route_changed) and result.get("ok") and result.get("applied"):
            metadata = dns_whitelist_metadata(domains) if domains is not None else {
                "hash": runtime["whitelistDnsHash"], "count": runtime["whitelistDnsCount"]}
            save_dns_protection_runtime(app_dir, {
                **runtime,
                "managedRevision": result["revision"],
                "managedBlockRevision": dns_managed_block_revision(next_text),
                "whitelistDnsHash": metadata["hash"],
                "whitelistDnsCount": metadata["count"],
                "updatedAt": int(time.time()),
            })
            if route_changed:
                append_dns_protection_event(app_dir, "whitelist_dns_route",
                                            f"DNS-маршрут автоматически переключён: {old_group} → {new_group}",
                                            proxyGroup=new_group, normalProxyGroup=runtime["proxyGroup"])
            if domains is not None:
                append_dns_protection_event(app_dir, "whitelist_dns_synced",
                                        "Яндекс DoT обновлён вместе с временными правилами белых списков",
                                        whitelistDnsCount=metadata["count"])
        return result


def build_dns_whitelist_policy(domains):
    return "\n".join([
        DNS_WHITELIST_BEGIN,
        *[line for domain in domains for line in (
            f"    {yaml_single_quote('+.' + domain)}:",
            *[f"      - {yaml_single_quote(server)}" for server in DNS_WHITELIST_SERVERS],
        )],
        DNS_WHITELIST_END,
    ])


def build_dns_protection_block(proxy_group, ipv6_enabled, local_resolver=False, whitelist_domains=None, upstreams=None):
    upstreams = [f"{url}#{proxy_group}" for url in validate_dns_protection_upstreams(
        list(DNS_PROTECTION_UPSTREAMS) if upstreams is None else upstreams)]
    lines = [
        DNS_PROTECTION_MARKER_BEGIN,
        "dns:",
        "  enable: true",
        f"  listen: {yaml_single_quote(f':{DNS_PROTECTION_PORT}')}",
        f"  ipv6: {'true' if ipv6_enabled else 'false'}",
        "  enhanced-mode: redir-host",
        "  use-hosts: true",
        "  use-system-hosts: true",
        "  default-nameserver:",
        *[f"    - {address}" for address in DNS_PROTECTION_BOOTSTRAP],
        "  proxy-server-nameserver:",
        f"    - {yaml_single_quote(DNS_PROTECTION_PROXY_RESOLVER)}",
        "  nameserver:",
        *[f"    - {yaml_single_quote(url)}" for url in upstreams],
    ]
    if local_resolver or whitelist_domains:
        lines.append("  nameserver-policy:")
    if local_resolver:
        for domain in DNS_PROTECTION_LOCAL_NAMES:
            lines.extend([
                f"    {yaml_single_quote(domain)}:",
                f"      - 'udp://127.0.0.1:{DNS_PROTECTION_LOCAL_PORT}'",
            ])
    if whitelist_domains:
        lines.append(build_dns_whitelist_policy(whitelist_domains))
    lines.append(DNS_PROTECTION_MARKER_END)
    return "\n".join(lines) + "\n"


def prepare_dns_protection_text(text, proxy_group, ipv6_enabled, local_resolver=False, whitelist_domains=None, upstreams=None):
    lines, managed_range = dns_protection_managed_range(text)
    if has_top_level_dns_config(text, ignore_range=managed_range):
        raise ValueError("Конфигурация уже содержит раздел dns верхнего уровня, не управляемый MihUI")
    block = build_dns_protection_block(proxy_group, ipv6_enabled, local_resolver, whitelist_domains, upstreams)
    if managed_range:
        return "".join(lines[:managed_range[0]]) + block + "".join(lines[managed_range[1]:])
    prefix = str(text or "")
    if prefix and not prefix.endswith(("\n", "\r")):
        prefix += "\n"
    if prefix and not prefix.endswith("\n\n"):
        prefix += "\n"
    return prefix + block


def remove_dns_protection_text(text):
    lines, managed_range = dns_protection_managed_range(text)
    if not managed_range:
        return str(text or "")
    before = "".join(lines[:managed_range[0]])
    after = "".join(lines[managed_range[1]:])
    if before.endswith("\r\n\r\n"):
        before = before[:-2]
    elif before.endswith("\n\n"):
        before = before[:-1]
    return before + after


def find_dns_tool(app_dir, name):
    env_key = f"MIHUI_DNS_{name.upper()}_BIN"
    configured = get_env(app_dir).get(env_key, "")
    candidates = [
        configured,
        f"/usr/sbin/{name}",
        f"/sbin/{name}",
        f"/usr/bin/{name}",
        f"/bin/{name}",
        f"/opt/sbin/{name}",
        f"/opt/bin/{name}",
        shutil.which(name) or "",
    ]
    for candidate in candidates:
        if candidate and (Path(candidate).is_file() or shutil.which(candidate)):
            return str(candidate)
    return ""


def run_dns_tool(binary, arguments, timeout=5):
    if not binary:
        return {"ok": False, "returncode": None, "message": "Системная утилита недоступна"}
    try:
        result = subprocess.run(
            [binary, *list(arguments)],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=timeout,
            check=False,
        )
        output = result.stdout.decode("utf-8", "replace").strip()
        return {
            "ok": result.returncode == 0,
            "returncode": result.returncode,
            "output": output,
            "message": output[-300:],
        }
    except subprocess.TimeoutExpired:
        return {"ok": False, "returncode": None, "message": "Превышено время ожидания команды", "output": ""}
    except Exception as error:
        return {"ok": False, "returncode": None, "message": str(error)[:300], "output": ""}


def valid_dns_interface_name(value):
    return bool(re.fullmatch(r"[A-Za-z0-9_.:-]{1,32}", str(value or "")))


def discover_dns_lan_addresses(app_dir, ip_binary=None, lan_interfaces=None):
    ip_binary = ip_binary or find_dns_tool(app_dir, "ip")
    result = run_dns_tool(ip_binary, ["-o", "addr", "show"])
    if not result["ok"]:
        return {
            "ok": False,
            "interfaces": [],
            "candidateInterfaces": [],
            "candidates": [],
            "selection": {"state": "unavailable", "message": "Не удалось получить адреса локальных сетей."},
            "bindings": [],
            "ipv4": [],
            "ipv6": [],
            "message": result["message"],
        }

    configured = get_env(app_dir).get("MIHUI_DNS_LAN_INTERFACES", "")
    configured_interfaces = [value.strip() for value in configured.split(",")] if configured.strip() else []
    explicit_empty_selection = lan_interfaces == []
    if lan_interfaces is None:
        lan_interfaces = load_dns_protection_runtime(app_dir).get("lanInterfaces", [])
    selected_interfaces = lan_interfaces or configured_interfaces
    records = []
    for raw_line in result.get("output", "").splitlines():
        match = re.match(r"^\d+:\s+([^\s]+)\s+(inet6?)\s+([^/\s]+)/", raw_line)
        if not match:
            continue
        interface = match.group(1).split("@", 1)[0]
        if not valid_dns_interface_name(interface):
            continue
        is_bridge = (Path("/sys/class/net") / interface / "bridge").is_dir()
        if not is_bridge and not interface.startswith("br") and interface not in configured_interfaces:
            continue
        try:
            address = ipaddress.ip_address(match.group(3))
        except ValueError:
            continue
        if address.is_loopback or address.is_unspecified or address.is_multicast:
            continue
        records.append((interface, match.group(2), str(address)))

    detected_interfaces = list(dict.fromkeys(item[0] for item in records))
    candidates = [
        {
            "interface": interface,
            "ipv4": list(dict.fromkeys(item[2] for item in records if item[0] == interface and item[1] == "inet")),
            "ipv6": list(dict.fromkeys(item[2] for item in records if item[0] == interface and item[1] == "inet6")),
        }
        for interface in detected_interfaces
    ]
    if explicit_empty_selection:
        selection = {"state": "required", "message": "Локальные сети не выбраны. Выберите хотя бы одну сеть."}
        records = []
    elif selected_interfaces and (
        any(not valid_dns_interface_name(item) for item in selected_interfaces)
        or not set(selected_interfaces).issubset(detected_interfaces)
    ):
        selection = {"state": "invalid", "message": "Выбранные интерфейсы недоступны или не относятся к локальным сетям. Повторно выберите все нужные локальные сети."}
        records = []
    elif selected_interfaces:
        selection = {"state": "ready", "message": "Выбранные интерфейсы локальных сетей обнаружены."}
        records = [item for item in records if item[0] in selected_interfaces]
    elif len(detected_interfaces) > 1:
        selection = {"state": "required", "message": "Обнаружено несколько сетевых мостов. Выберите локальные сети или явно задайте MIHUI_DNS_LAN_INTERFACES."}
        records = []
    elif records:
        selection = {"state": "ready", "message": "Единственный мост локальной сети выбран автоматически."}
    else:
        selection = {"state": "unavailable", "message": "Адреса мостов локальных сетей не обнаружены."}

    return {
        "ok": bool(records),
        "interfaces": list(dict.fromkeys(item[0] for item in records)),
        "candidateInterfaces": detected_interfaces,
        "candidates": candidates,
        "selection": selection,
        "bindings": [
            {
                "interface": item[0],
                "family": "ipv6" if item[1] == "inet6" else "ipv4",
                "address": item[2],
            }
            for item in records
        ],
        "ipv4": list(dict.fromkeys(item[2] for item in records if item[1] == "inet")),
        "ipv6": list(dict.fromkeys(item[2] for item in records if item[1] == "inet6")),
        "message": selection["message"],
    }


def get_dns_proxy_groups(app_dir):
    try:
        proxies, _ = load_resource_monitor_proxy_snapshot(app_dir)
    except Exception as error:
        return {"ok": False, "groups": [], "message": str(error)[:300]}
    groups = []
    for name, item in proxies.items():
        if not isinstance(item, dict) or not isinstance(item.get("all"), list):
            continue
        normalized = str(item.get("name") or name or "").strip()
        if normalized and len(normalized) <= 128 and not any(char in normalized for char in "\r\n#&"):
            groups.append(normalized)
    return {"ok": True, "groups": list(dict.fromkeys(groups)), "proxies": proxies, "message": ""}


def validate_dns_smart_group_request(payload):
    if not isinstance(payload, dict):
        raise TypeError("Запрос должен быть объектом")
    if set(payload) != {"sourceGroup", "expectedRevision"}:
        raise ValueError("Укажите sourceGroup и expectedRevision")
    source = payload["sourceGroup"]
    revision = payload["expectedRevision"]
    if not isinstance(source, str) or not source.strip() or len(source) > 128 or any(char in source for char in "\r\n#&"):
        raise ValueError("Некорректное имя группы-источника")
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{64}", revision):
        raise ValueError("Требуется ревизия конфигурации")
    return {"sourceGroup": source.strip(), "expectedRevision": revision}


def dns_smart_config_groups(text):
    lines, newline, trailing = split_whitelist_config_lines(text)
    start = next((i for i, line in enumerate(lines) if re.fullmatch(r"proxy-groups\s*:\s*", strip_yaml_comment(line))), None)
    if start is None:
        raise ValueError("Раздел proxy-groups должен быть записан обычным YAML-списком")
    end = next((i for i in range(start + 1, len(lines)) if lines[i].strip() and not lines[i].startswith((" ", "#"))), len(lines))
    headers = [(i, re.match(r"^( +)-\s+(.+)$", strip_yaml_comment(lines[i]))) for i in range(start + 1, end)]
    headers = [(i, match) for i, match in headers if match]
    if headers:
        headers = [(i, match) for i, match in headers if len(match.group(1)) == len(headers[0][1].group(1))]
    groups = {}
    for index, (position, match) in enumerate(headers):
        stop = headers[index + 1][0] if index + 1 < len(headers) else end
        indent = len(match.group(1)) + 2
        fields = {}
        current = None
        for line in [" " * indent + match.group(2), *lines[position + 1:stop]]:
            field = re.match(rf"^ {{{indent}}}([\w-]+|<<)\s*:", line)
            if field:
                current = field.group(1)
                fields[current] = []
            if current:
                fields[current].append(line)
        name_line = fields.get("name", [""])[0]
        name_match = re.match(r"^\s*name\s*:\s*(.+)$", strip_yaml_comment(name_line))
        if not name_match:
            raise ValueError("Группы proxy-groups должны быть записаны обычными YAML-блоками с name")
        name = clean_yaml_key(name_match.group(1))
        if name in groups:
            raise ValueError("В конфигурации повторяется имя прокси-группы")
        groups[name] = {"fields": fields, "indent": indent}
    return lines, newline, trailing, end, groups


def dns_smart_source_pool(source, groups, proxies, visiting=None):
    visiting = set(visiting or ())
    item = proxies.get(source, {})
    configured = groups.get(source)
    members = item.get("all")
    if source in visiting or len(visiting) >= 32 or not configured or not isinstance(members, list) or not members:
        raise ValueError("Выберите группу с собственными нодами или подписками")
    fields = configured["fields"]
    declared = dns_config_list_values(fields.get("proxies", []), "proxies")
    if "proxies" in fields and not declared and not re.fullmatch(r"\s*proxies\s*:\s*\[\s*\]\s*", strip_yaml_comment(fields["proxies"][0])):
        raise ValueError("Список proxies группы-источника не удалось прочитать")
    members = list(dict.fromkeys([*members, *declared]))
    if not check_dns_proxy_route({**proxies, "__mihui_dns_pool__": {"type": "Smart", "all": members}}, "__mihui_dns_pool__")["ok"]:
        raise ValueError("В группе-источнике есть DIRECT либо неподтверждённый прокси-путь")
    if "<<" in fields:
        raise ValueError("Для создания DNS-SMART выберите группу без YAML merge")
    keys = {"proxies", "use", "include-all", "include-all-proxies", "include-all-providers", "filter", "exclude-filter", "exclude-type"}
    pool = [line[configured["indent"]:] for key, block in fields.items() if key in keys for line in block]
    pool = [line.rstrip() for line in pool]
    while pool and (not pool[-1] or pool[-1].lstrip().startswith("#")):
        pool.pop()
    children = [member for member in members if isinstance(proxies.get(member, {}).get("all"), list)]
    if not children:
        if not any(key in fields for key in ("proxies", "use", "include-all", "include-all-proxies", "include-all-providers")):
            raise ValueError("Источники нод группы не удалось прочитать из конфигурации")
        return pool
    if len(children) != len(members) or set(fields).intersection(keys) != {"proxies"}:
        raise ValueError("Выберите вложенную группу с собственными нодами или подписками, например FASTEST")
    child_pools = [dns_smart_source_pool(child, groups, proxies, visiting | {source}) for child in children]
    if any(child != child_pools[0] for child in child_pools[1:]):
        raise ValueError("Вложенные группы имеют разные источники или фильтры; выберите одну из них")
    return child_pools[0]


def get_dns_smart_group_status(app_dir, config_text=None):
    text = config_text if config_text is not None else read_config_text(get_config_path(app_dir))
    status = {"name": DNS_SMART_GROUP, "available": False, "exists": False, "sources": [], "message": "Для DNS-SMART установите Prizrak-Core"}
    if get_mihomo_core(app_dir) != "prizrak":
        return status
    support = get_resource_smart_support(app_dir)
    status.update(available=support["supported"], message=support["message"])
    if not status["available"]:
        return status
    try:
        _, _, _, _, groups = dns_smart_config_groups(text)
        snapshot = get_dns_proxy_groups(app_dir)
        proxies = snapshot.get("proxies", {})
        status["exists"] = DNS_SMART_GROUP in groups or DNS_SMART_GROUP in proxies
        for name in snapshot.get("groups", []):
            if name == DNS_SMART_GROUP:
                continue
            try:
                dns_smart_source_pool(name, groups, proxies)
                status["sources"].append(name)
            except ValueError:
                pass
        status["message"] = "DNS-SMART уже существует" if status["exists"] else (
            "Prizrak выберет ноды для DNS из выбранного источника" if status["sources"] else
            snapshot.get("message") or "Не найдена безопасная группа с собственными нодами или подписками"
        )
    except ValueError as error:
        status["message"] = str(error)
    return status


def create_dns_smart_group(app_dir, request_data):
    with dns_protection_lock, whitelist_monitor_lock, config_write_lock:
        text = read_config_text(get_config_path(app_dir))
        revision = config_revision(text)
        if request_data["expectedRevision"] != revision:
            return {"ok": False, "stage": "conflict", "currentRevision": revision, "message": "Конфигурация изменилась после загрузки настроек"}
        runtime = load_dns_protection_runtime(app_dir)
        active = runtime["requestedMode"] == "active"
        if runtime["requestedMode"] not in {"system", "active"} or runtime.get("fallbackPending"):
            return {"ok": False, "stage": "preflight", "message": "Создание DNS-SMART доступно в системном режиме или при работающем защищённом DNS"}
        if get_mihomo_core(app_dir) != "prizrak":
            return {"ok": False, "stage": "unsupported", "message": "Для DNS-SMART установите Prizrak-Core"}
        support = get_resource_smart_support(app_dir)
        if not support["supported"]:
            return {"ok": False, "stage": "unsupported", "message": support["message"]}
        try:
            lines, newline, trailing, end, groups = dns_smart_config_groups(text)
            snapshot = get_dns_proxy_groups(app_dir)
            proxies = snapshot.get("proxies", {})
            if DNS_SMART_GROUP in groups or DNS_SMART_GROUP in proxies:
                return {"ok": False, "stage": "conflict", "message": "Группа DNS-SMART уже существует; существующая группа не изменена"}
            pool = dns_smart_source_pool(request_data["sourceGroup"], groups, proxies)
        except ValueError as error:
            return {"ok": False, "stage": "preflight", "message": str(error)}
        item_indent = " " * (next(iter(groups.values()))["indent"] - 2)
        field_indent = item_indent + "  "
        block = [f"{item_indent}- name: {DNS_SMART_GROUP}", f"{field_indent}type: smart", f"{field_indent}uselightgbm: true", f"{field_indent}collectdata: false", *[field_indent + line if line else "" for line in pool]]
        lines[end:end] = block
        proposed = join_whitelist_config_lines(lines, newline, trailing)
        if active:
            if not runtime.get("managedBlockRevision") or dns_managed_block_revision(text) != runtime["managedBlockRevision"]:
                return {"ok": False, "stage": "preflight", "message": "Активный DNS-блок изменён или его владение не подтверждено"}
            try:
                check = check_mihomo_config(app_dir, proposed)
                if not check["ok"]:
                    return {"ok": False, "stage": "check", "check": check, "message": check.get("message", "Конфигурация DNS-SMART не прошла проверку")}
                paused = pause_active_dns_for_change(app_dir, text, runtime)
            except Exception as error:
                paused = {"ok": False, "stage": "preflight", "message": str(error)[:300]}
            if not paused["ok"]:
                return dns_change_failure(paused, restore_active_dns_after_change(app_dir, text, runtime, revision)) if paused.get("suspended") else paused
        try:
            result = save_checked_config(app_dir, proposed, expected_revision=revision)
        except Exception as error:
            result = {"ok": False, "stage": "apply", "message": f"Создание DNS-SMART прервано: {str(error)[:300]}"}
        if result.get("ok") and result.get("applied"):
            if active:
                restored = restore_active_dns_after_change(app_dir, proposed, runtime, result["revision"], config_applied=True)
                if not restored["ok"]:
                    recovered = restore_active_dns_after_change(app_dir, text, runtime, config_revision(proposed))
                    return dns_change_failure({"ok": False, "stage": "restore", "message": "После создания DNS-SMART прежний активный DNS не был подтверждён", "creation": result}, recovered)
                return {**result, **{key: restored[key] for key in ("mode", "runtime", "proxyGroup", "revision", "text")},
                        "group": DNS_SMART_GROUP, "restoration": restored,
                        "message": "DNS-SMART создана. Текущая DNS-группа сохранена; новую группу можно применить отдельно"}
            return {**result, "group": DNS_SMART_GROUP, "text": proposed, "message": "DNS-SMART создана. Выберите её для DNS и выполните обычную проверку настроек"}
        if active:
            expected = result.get("revision", config_revision(proposed))
            return dns_change_failure(result, restore_active_dns_after_change(app_dir, text, runtime, expected))
        return {**result, "ok": False}


def check_dns_proxy_route(proxies, group):
    blocked_path = []

    def check(name, visiting):
        nonlocal blocked_path
        if not isinstance(name, str) or name in visiting or len(visiting) >= 32:
            blocked_path = [*visiting, str(name)]
            return False
        item = proxies.get(name)
        if not isinstance(item, dict):
            blocked_path = [*visiting, name]
            return False
        kind = str(item.get("type") or "").casefold().replace("-", "")
        if not kind or kind in {"direct", "compatible", "pass", "reject", "rejectdrop", "dns"}:
            blocked_path = [*visiting, name]
            return False
        members = item.get("all")
        if members is None:
            return True
        if not isinstance(members, list):
            return False
        if not members:
            members = [item.get("emptyFallback")]
        elif kind == "selector":
            selected = item.get("now")
            if selected not in members:
                return False
            members = [selected]
        elif kind not in {"urltest", "fallback", "loadbalance", "smart"}:
            return False
        return all(check(member, (*visiting, name)) for member in members)

    ok = isinstance(proxies, dict) and check(group, ())
    message = "Выбранная DNS-группа ведёт в прокси" if ok else (
        "DNS-группа ведёт в DIRECT либо её прокси-путь не подтверждён. Выберите группу с прокси без прямого выхода")
    if not ok and blocked_path:
        message += ": " + " → ".join(blocked_path)
    return {"ok": ok, "message": message, **({"blockedPath": blocked_path} if not ok else {})}


def probe_dns_endpoint(
    address,
    port,
    protocol,
    timeout_ms=1000,
    query_name=DNS_LAB_QUERY_NAME,
    accepted_rcodes=(0,),
):
    started = time.monotonic()
    result = {
        "address": address,
        "port": int(port),
        "transport": protocol,
        "ok": False,
        "latencyMs": None,
    }
    query_id, packet = build_dns_query(query_name)
    family = socket.AF_INET6 if ":" in address else socket.AF_INET
    endpoint = (address, int(port))
    try:
        if protocol == "udp":
            with socket.socket(family, socket.SOCK_DGRAM) as stream:
                stream.settimeout(timeout_ms / 1000)
                stream.sendto(packet, endpoint)
                payload, _ = stream.recvfrom(4096)
        elif protocol == "tcp":
            with socket.create_connection(endpoint, timeout=timeout_ms / 1000) as stream:
                stream.settimeout(timeout_ms / 1000)
                stream.sendall(struct.pack("!H", len(packet)) + packet)
                size = struct.unpack("!H", receive_exact(stream, 2))[0]
                payload = receive_exact(stream, size)
        else:
            raise ValueError("Неподдерживаемый транспорт DNS")
        parsed = parse_dns_response(payload, query_id)
        result.update(parsed)
        result["ok"] = parsed["rcode"] in accepted_rcodes
    except Exception as error:
        result["error"] = dns_lab_error(error)
    result["latencyMs"] = max(1, round((time.monotonic() - started) * 1000))
    return result


def probe_mihomo_dns_listener(ipv6_enabled, timeout_ms=2000):
    addresses = ["127.0.0.1", "::1"] if ipv6_enabled else ["127.0.0.1"]
    query_name = f"mihui-{uuid.uuid4().hex}.example.com"
    probes = [
        probe_dns_endpoint(
            address,
            DNS_PROTECTION_PORT,
            protocol,
            timeout_ms,
            query_name=query_name,
            accepted_rcodes=(0, 3),
        )
        for address in addresses
        for protocol in ("udp", "tcp")
    ]
    return {
        "ok": bool(probes) and all(item["ok"] for item in probes),
        "queryName": query_name,
        "probes": probes,
    }


def probe_dns_local_resolver():
    probes = [
        probe_dns_endpoint("127.0.0.1", DNS_PROTECTION_LOCAL_PORT, protocol, 700)
        for protocol in ("udp", "tcp")
    ]
    udp_ok = probes[0]["ok"]
    return {
        "ok": udp_ok,
        "udp": probes[0],
        "tcp": probes[1],
        "tcpDiagnosticOk": probes[1]["ok"],
        "address": "127.0.0.1",
        "port": DNS_PROTECTION_LOCAL_PORT,
    }


def probe_system_dns_fallback(bindings, timeout_ms=1200):
    query_name = f"mihui-system-{uuid.uuid4().hex}.example.com"
    probes = []
    normalized_bindings = []
    for binding in bindings:
        address = str(binding.get("address") or "")
        interface = str(binding.get("interface") or "")
        try:
            parsed = ipaddress.ip_address(address)
        except ValueError:
            continue
        target = f"{address}%{interface}" if parsed.version == 6 and parsed.is_link_local and interface else address
        normalized_bindings.append({"address": address, "interface": interface, "target": target})
        for protocol in ("udp", "tcp"):
            probe = probe_dns_endpoint(
                target,
                53,
                protocol,
                timeout_ms,
                query_name=query_name,
                accepted_rcodes=(0, 3),
            )
            probe["lanAddress"] = address
            probe["interface"] = interface
            probes.append(probe)
    udp_probes = [item for item in probes if item["transport"] == "udp"]
    tcp_probes = [item for item in probes if item["transport"] == "tcp"]
    udp_ready = bool(normalized_bindings) and len(udp_probes) == len(normalized_bindings) and all(item["ok"] for item in udp_probes)
    state = "ready" if udp_ready else ("failed" if normalized_bindings else "not-tested")
    messages = {
        "ready": "Системный DNS ответил на новые UDP-запросы по всем адресам выбранных локальных сетей.",
        "failed": "Системный DNS не ответил на новый UDP-запрос хотя бы по одному адресу выбранных локальных сетей.",
        "not-tested": "Системный DNS не проверен: сначала выберите локальные сети.",
    }
    return {
        "ok": udp_ready,
        "state": state,
        "message": messages[state],
        "queryName": query_name,
        "bindings": normalized_bindings,
        "probes": probes,
        "udpReady": udp_ready,
        "tcpDiagnosticOk": bool(tcp_probes) and all(item["ok"] for item in tcp_probes),
    }


def dns_chain_is_safe(binary, chain):
    result = run_dns_tool(binary, ["-t", "nat", "-S", chain])
    if result["returncode"] not in {0, 1}:
        return False
    if result["returncode"] == 1:
        return True
    for line in result.get("output", "").splitlines():
        if line.startswith(f"-N {chain}"):
            continue
        if DNS_PROTECTION_COMMENT not in line:
            return False
    return True


def parse_router_dns_settings(running_config, available=True):
    if not available:
        return {
            "provider": {
                "ignoreIpv4": None,
                "ignoreIpv6": None,
                "servers": [],
                "state": "unknown",
                "changed": False,
            },
            "transit": {"blocked": None, "state": "unknown", "changed": False},
            "system": {"servers": [], "state": "unknown"},
        }
    lines = [line.strip() for line in str(running_config or "").splitlines() if line.strip()]
    ignore4_on = any(
        re.search(r"\b(?:ip dhcp client|ipcp) no name-servers\b", line)
        for line in lines
    )
    ignore4_off = any(
        re.search(r"\b(?:ip dhcp client|ipcp) name-servers\b", line)
        and " no name-servers" not in line
        for line in lines
    )
    ignore6_on = any(
        re.fullmatch(r"no interface \S+ ipv6 name-servers auto", line)
        for line in lines
    )
    ignore6_off = any(
        re.fullmatch(r"interface \S+ ipv6 name-servers auto", line)
        for line in lines
    )
    transit_on = "dns-proxy intercept enable" in lines
    transit_off = "no dns-proxy intercept enable" in lines
    system_servers = []
    for line in lines:
        match = re.match(r"^(?:ip|ipv6) name-server\s+([^\s]+)", line)
        if not match:
            continue
        try:
            system_servers.append(str(ipaddress.ip_address(match.group(1))))
        except ValueError:
            continue
    provider_state = "detected" if any((ignore4_on, ignore4_off, ignore6_on, ignore6_off)) else "unknown"
    return {
        "provider": {
            "ignoreIpv4": True if ignore4_on else (False if ignore4_off else None),
            "ignoreIpv6": True if ignore6_on else (False if ignore6_off else None),
            "servers": [],
            "state": provider_state,
            "changed": False,
        },
        "transit": {
            "blocked": True if transit_on else (False if transit_off else None),
            "state": "detected" if transit_on or transit_off else "unknown",
            "changed": False,
        },
        "system": {
            "servers": list(dict.fromkeys(system_servers)),
            "state": "detected" if system_servers else "unknown",
        },
    }


def parse_provider_dns_servers(payload):
    if not isinstance(payload, (dict, list)):
        raise ValueError("Некорректный ответ локального API роутера.")
    details = []
    seen = set()
    recognized = payload == []
    pending = [payload]
    while pending:
        value = pending.pop()
        if isinstance(value, list):
            pending.extend(reversed(value))
            continue
        if not isinstance(value, dict):
            continue
        if value.get("status") == "error":
            raise ValueError("Локальный API роутера не смог прочитать DNS-серверы.")
        if "server" in value:
            if not isinstance(value["server"], (dict, list)):
                raise ValueError("Некорректный список DNS-серверов в ответе роутера.")
            recognized = True
        service = value.get("service")
        if isinstance(service, str) and "address" in value:
            recognized = True
        if isinstance(service, str) and service.casefold().startswith("dhcp"):
            address = value.get("address")
            if not isinstance(address, str):
                raise ValueError("Некорректный адрес DNS провайдера в ответе роутера.")
            try:
                address = str(ipaddress.ip_address(address))
            except ValueError:
                raise ValueError("Некорректный адрес DNS провайдера в ответе роутера.") from None
            interface = value.get("interface", "")
            interface = interface if isinstance(interface, str) else ""
            key = (address, interface, service)
            if key not in seen:
                seen.add(key)
                details.append({"address": address, "interface": interface, "service": service})
        pending.extend(reversed(list(value.values())))
    if not recognized:
        raise ValueError("В ответе роутера не найден список DNS-серверов.")
    return {
        "servers": list(dict.fromkeys(item["address"] for item in details)),
        "details": details,
        "serversState": "detected" if details else "empty",
    }


class RciNoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def valid_rci_token(token):
    return isinstance(token, str) and bool(re.fullmatch(r"[A-Za-z0-9._~+/=-]{1,512}", token))


def read_rci_token(app_dir):
    if app_dir is None:
        return ""
    try:
        token = (Path(app_dir) / "rci-token").read_text(encoding="utf-8").strip()
        return token if valid_rci_token(token) else ""
    except (OSError, UnicodeError):
        return ""


def rci_request(path, token=""):
    request = urllib.request.Request("http://127.0.0.1:79/rci/" + path, headers={"Accept": "application/json"})
    if token:
        request.add_header("X-NDMA-TKN", token)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), RciNoRedirect())
    with opener.open(request, timeout=2) as response:
        data = response.read(256 * 1024 + 1)
    if len(data) > 256 * 1024:
        raise ValueError("Ответ локального API роутера слишком большой.")
    return json.loads(data)


def probe_rci_token(token="", path="show/version"):
    try:
        data = rci_request(path, token)
        if path == "show/version" and not (isinstance(data, dict) and isinstance(data.get("release"), str)):
            return 0, None
        return 200, data
    except urllib.error.HTTPError as error:
        error.close()
        return error.code, None
    except (urllib.error.URLError, OSError, ValueError, RecursionError):
        return 0, None


def generate_rci_token(app_dir):
    result = run_dns_tool(find_dns_tool(app_dir, "ndmc"), ["-c", "authentication token generate MihUI"], timeout=5)
    if not result["ok"]:
        return ""
    match = re.search(r"(?m)^[ \t]*value:[ \t]*(?:\r?\n[ \t]*)?([^\s]+)", result.get("output", ""))
    token = match.group(1) if match else ""
    return token if valid_rci_token(token) else ""


def ensure_rci_token(app_dir, manual_token=None, force=False, required_path=None):
    if manual_token is not None and not valid_rci_token(manual_token):
        raise ValueError("Некорректный RCI-токен")
    path = Path(app_dir) / "rci-token"
    with rci_token_lock:
        token = read_rci_token(app_dir)

        def status(state, message):
            return {"ok": state in {"active", "not-required"}, "state": state,
                    "configured": bool(read_rci_token(app_dir)), "message": message}

        def probe(value=""):
            return probe_rci_token(value, required_path) if required_path else probe_rci_token(value)

        def firmware_needs_token(data):
            release = re.match(r"(\d+)\.(\d+)", data.get("release", "")) if isinstance(data, dict) else None
            return bool(release and tuple(map(int, release.groups())) >= (5, 2))

        if manual_token is not None:
            code, _ = probe(manual_token)
            if code != 200:
                return status("error", "Введённый RCI-токен не подтверждён роутером.")
            try:
                write_text_atomic(path, manual_token + "\n", mode=0o600)
            except OSError:
                return status("error", "Не удалось сохранить RCI-токен.")
            rci_retry_after.pop(path, None)
            return status("active", "RCI-токен сохранён и проверен.")

        code, data = probe(token)
        if code in (401, 403):
            # Do not create a credential on a transient authentication or network error.
            code, data = probe(token)
        if code == 200 and token:
            return status("active", "RCI-токен работает.")
        if code == 200:
            # Older firmware permits local RCI without a token.
            if required_path or not firmware_needs_token(data):
                return status("not-required", "Токен для локального RCI не требуется.")
        elif code in (401, 403):
            if token:
                plain_code, plain_data = probe()
                if plain_code == 200 and (required_path or not firmware_needs_token(plain_data)):
                    return status("not-required", "Токен для локального RCI не требуется.")
                if plain_code not in (200, 401, 403):
                    return status("unavailable", "Локальный RCI недоступен.")
        else:
            return status("unavailable", "Локальный RCI недоступен.")

        if not force and time.monotonic() < rci_retry_after.get(path, 0):
            return status("manual-required", "Автоматическое создание не подтверждено. Можно ввести токен вручную.")
        rci_retry_after[path] = time.monotonic() + 300
        new_token = generate_rci_token(app_dir)
        if not new_token:
            return status("manual-required", "Не удалось создать токен автоматически. Создайте токен MihUI в настройках роутера.")
        try:
            # Keep a generated token even if the verification is temporarily unavailable.
            write_text_atomic(path, new_token + "\n", mode=0o600)
        except OSError:
            return status("error", "Не удалось сохранить созданный RCI-токен.")
        if probe(new_token)[0] != 200:
            return status("error", "Токен создан, но роутер пока не подтвердил его.")
        rci_retry_after.pop(path, None)
        return status("active", "RCI-токен MihUI создан и проверен.")


def discover_provider_dns_servers(app_dir=None):
    try:
        try:
            data = rci_request("show/ip/name-server", read_rci_token(app_dir))
        except urllib.error.HTTPError as error:
            if app_dir is None or error.code not in (401, 403):
                raise
            error.close()
            status = ensure_rci_token(app_dir, required_path="show/ip/name-server")
            if status["state"] not in {"active", "not-required"}:
                raise
            token = read_rci_token(app_dir) if status["state"] == "active" else ""
            data = rci_request("show/ip/name-server", token)
        return parse_provider_dns_servers(data)
    except urllib.error.HTTPError as error:
        error.close()
        message = f"Локальный API роутера недоступен (HTTP {error.code})."
    except (urllib.error.URLError, OSError, TimeoutError):
        message = "Не удалось получить DNS провайдера через локальный API роутера."
    except (ValueError, RecursionError):
        message = "Локальный API роутера вернул некорректные данные DNS."
    return {"servers": [], "details": [], "serversState": "unknown", "error": message}


def collect_dns_protection_capabilities(app_dir, proxy_group="", lan_interfaces=None):
    app_dir = Path(app_dir)
    config_text = read_config_text(get_config_path(app_dir))
    runtime = load_dns_protection_runtime(app_dir)
    managed = has_managed_dns_config(config_text)
    try:
        _, managed_range = dns_protection_managed_range(config_text)
        unmanaged_dns = has_top_level_dns_config(config_text, ignore_range=managed_range)
        markers_ok = True
    except ValueError:
        unmanaged_dns = True
        markers_ok = False

    tools = {
        name: find_dns_tool(app_dir, name)
        for name in ("ndmc", "ip", "iptables", "ip6tables", "ipset")
    }
    root = bool(hasattr(os, "geteuid") and os.geteuid() == 0)
    lan = discover_dns_lan_addresses(app_dir, tools["ip"], lan_interfaces=lan_interfaces)
    ipv6_client_dns = bool(lan.get("ipv6"))
    groups = get_dns_proxy_groups(app_dir)
    selected_group = proxy_group or runtime.get("proxyGroup") or "PROXY"
    if not proxy_group and selected_group not in groups.get("groups", []):
        selected_group = "PROXY" if "PROXY" in groups.get("groups", []) else next(iter(groups.get("groups", [])), "")
    effective_group = effective_dns_proxy_group(config_text, selected_group)
    proxy_route = check_dns_proxy_route(groups.get("proxies", {}), effective_group)

    ndmc = run_dns_tool(tools["ndmc"], ["-c", "show running-config"])
    running_config = ndmc.get("output", "") if ndmc["ok"] else ""
    router_dns = parse_router_dns_settings(running_config, available=ndmc["ok"])
    router_dns["provider"].update(discover_provider_dns_servers(app_dir))
    dns_override = any(
        strip_yaml_comment(line).strip() == "opkg dns-override"
        for line in running_config.splitlines()
    )
    port53 = get_port_listeners(53)
    ndnproxy_protocols = {
        item["protocol"]
        for item in port53["listeners"]
        if "ndnproxy" in {owner.casefold() for owner in item.get("owners", [])}
    }
    ndnproxy_ready = {"udp", "tcp"}.issubset(ndnproxy_protocols)
    if ipv6_client_dns:
        ndnproxy_ready = ndnproxy_ready and {"udp6", "tcp6"}.issubset(ndnproxy_protocols)
    system_fallback = probe_system_dns_fallback(lan.get("bindings", []))

    port1053 = get_port_listeners(DNS_PROTECTION_PORT)
    listener_owners = {
        owner.casefold()
        for item in port1053["listeners"]
        for owner in item.get("owners", [])
    }
    port1053_ready = not port1053["listeners"] or (managed and listener_owners and listener_owners <= {"mihomo", "clash-meta"})

    iptables_version = run_dns_tool(tools["iptables"], ["--version"])
    iptables_nat = run_dns_tool(tools["iptables"], ["-t", "nat", "-S"])
    iptables_set = run_dns_tool(tools["iptables"], ["-m", "set", "-h"])
    iptables_comment = run_dns_tool(tools["iptables"], ["-m", "comment", "-h"])
    iptables_set_ready = iptables_set["ok"] or "--match-set" in iptables_set.get("output", "")
    iptables_comment_ready = iptables_comment["ok"] or "--comment" in iptables_comment.get("output", "")
    ipset_help = run_dns_tool(tools["ipset"], ["help", "hash:ip"])
    ipset_output = ipset_help.get("output", "").casefold()
    ipset_timeout = ipset_help["ok"] and "timeout" in ipset_output
    ipset_ipv6 = ipset_timeout and "inet6" in ipset_output
    chain4_safe = bool(tools["iptables"] and dns_chain_is_safe(tools["iptables"], DNS_PROTECTION_CHAIN4))

    ip6tables_ready = True
    chain6_safe = True
    if ipv6_client_dns:
        version6 = run_dns_tool(tools["ip6tables"], ["--version"])
        nat6 = run_dns_tool(tools["ip6tables"], ["-t", "nat", "-S"])
        set6 = run_dns_tool(tools["ip6tables"], ["-m", "set", "-h"])
        comment6 = run_dns_tool(tools["ip6tables"], ["-m", "comment", "-h"])
        set6_ready = set6["ok"] or "--match-set" in set6.get("output", "")
        comment6_ready = comment6["ok"] or "--comment" in comment6.get("output", "")
        ip6tables_ready = version6["ok"] and nat6["ok"] and set6_ready and comment6_ready and ipset_ipv6
        chain6_safe = bool(tools["ip6tables"] and dns_chain_is_safe(tools["ip6tables"], DNS_PROTECTION_CHAIN6))

    local_resolver = probe_dns_local_resolver()
    checks = []

    def add_check(check_id, ok, message, required=True):
        checks.append({"id": check_id, "ok": bool(ok), "required": bool(required), "message": message})

    add_check("root", root, "MihUI работает с правами root" if root else "Для MihUI требуются права root")
    add_check("mihomo-binary", bool(find_mihomo_binary(app_dir)), "Доступность исполняемого файла Mihomo")
    add_check("mihomo-api", groups["ok"], "API Mihomo доступен" if groups["ok"] else "API Mihomo недоступен")
    add_check("proxy-group", bool(selected_group and selected_group in groups.get("groups", [])), "Наличие выбранной прокси-группы")
    add_check("proxy-route", proxy_route["ok"], proxy_route["message"])
    add_check("config-ownership", markers_ok and not unmanaged_dns, "Отсутствие конфликтов с DNS-блоком, управляемым MihUI")
    add_check("ndmc", ndmc["ok"], "Чтение настроек роутера через ndmc")
    add_check("dns-override", not dns_override, "Отключение dns-override в XKeen")
    add_check("ndnproxy", ndnproxy_ready, "Использование системного DNS-порта 53 службой ndnproxy")
    add_check("system-fallback", system_fallback["ok"], system_fallback["message"])
    add_check("lan-selection", lan["selection"]["state"] == "ready", lan["selection"]["message"])
    add_check("lan-ipv4", lan["ok"] and bool(lan.get("ipv4")), "IPv4-адрес моста локальной сети обнаружен" if lan.get("ipv4") else lan["message"])
    add_check("port-1053", port1053_ready, "Порт 1053 свободен или занят DNS-службой Mihomo под управлением MihUI" if port1053_ready else "Порт 1053 занят другой службой")
    add_check("iptables", iptables_version["ok"] and iptables_nat["ok"] and iptables_set_ready and iptables_comment_ready, "Поддержка IPv4 NAT, ipset и проверки комментариев правил")
    add_check("ipset-timeout", ipset_timeout, "Ядро поддерживает срок действия записей ipset" if ipset_timeout else "Срок действия записей ipset не поддерживается")
    add_check("firewall-chain4", chain4_safe, "Имя цепочки IPv4 не конфликтует с чужими правилами" if chain4_safe else "Не подтверждена безопасность имени цепочки IPv4")
    add_check("ip6tables", ip6tables_ready, "Путь IPv6 NAT доступен" if ip6tables_ready else "Путь IPv6 NAT недоступен", required=ipv6_client_dns)
    add_check("firewall-chain6", chain6_safe, "Имя цепочки IPv6 не конфликтует с чужими правилами" if chain6_safe else "Не подтверждена безопасность имени цепочки IPv6", required=ipv6_client_dns)
    add_check("local-resolver", local_resolver["ok"], "Локальный UDP-резолвер 127.0.0.1:41100 доступен" if local_resolver["ok"] else "Локальный UDP-резолвер 127.0.0.1:41100 недоступен", required=False)

    activation_ready = all(item["ok"] for item in checks if item["required"])
    test_ids = {"root", "mihomo-binary", "mihomo-api", "proxy-group", "proxy-route", "config-ownership", "port-1053", "lan-selection"}
    test_ready = all(item["ok"] for item in checks if item["id"] in test_ids)
    return {
        "ready": activation_ready,
        "activationReady": activation_ready,
        "testReady": test_ready,
        "strictSupported": False,
        "checks": checks,
        "tools": {key: bool(value) for key, value in tools.items()},
        "lanInterfaces": lan.get("interfaces", []),
        "candidateLanInterfaces": lan.get("candidateInterfaces", []),
        "lanCandidates": lan["candidates"],
        "lanSelection": lan["selection"],
        "addresses": {"ipv4": lan.get("ipv4", []), "ipv6": lan.get("ipv6", [])},
        "ipv6ClientDns": ipv6_client_dns,
        "proxyGroups": groups.get("groups", []),
        "selectedProxyGroup": selected_group,
        "effectiveProxyGroup": effective_group,
        "whitelistRouting": has_whitelist_fallback_config(config_text),
        "proxyGroupOptions": [{"name": name, **check_dns_proxy_route(groups.get("proxies", {}), name)}
                              for name in groups.get("groups", [])],
        "proxyRoute": proxy_route,
        "localResolver": local_resolver,
        "dnsOverride": dns_override,
        "ndnproxy": {"ready": ndnproxy_ready, "protocols": sorted(ndnproxy_protocols)},
        "systemFallback": system_fallback,
        "port1053": {"ready": port1053_ready, "listeners": port1053["listeners"]},
        "managedConfig": managed,
        "routerDns": router_dns,
    }


def dns_protection_confirmation_plan(profile, confirmations=None):
    confirmations = confirmations or {}
    if profile != "strict":
        return []
    labels = {
        "providerDns": "Игнорировать DNS провайдера",
        "transitDns": "Перехватывать транзитный DNS",
        "wanReconnect": "Допустить переподключение WAN",
    }
    return [
        {"id": key, "label": label, "confirmed": confirmations.get(key) is True}
        for key, label in labels.items()
    ]


def dns_config_check_log_summary(config_check):
    summary = {
        "ok": bool(config_check.get("ok")),
        "available": bool(config_check.get("available")),
    }
    if isinstance(config_check.get("returncode"), int):
        summary["returncode"] = config_check["returncode"]
    if not summary["ok"]:
        # Validator output can contain config values or subscription URLs. Only
        # persist a recognized geodata error; detailed output stays in the response.
        missing = re.search(r"list ([A-Za-z0-9_.-]{1,80}) not found in (GeoSite|GeoIP)\.dat", str(config_check.get("message", "")))
        summary["message"] = f"Проверка DNS-конфигурации Mihomo не пройдена: {missing.group(0)}" if missing else "Проверка DNS-конфигурации Mihomo не пройдена. Подробности доступны в результатах предварительной проверки."
    return summary


def dns_resolver_warnings(capabilities):
    warnings = []
    if not capabilities["localResolver"]["ok"]:
        warnings.append({"code": "local-resolver", "message": "Локальный UDP-резолвер 127.0.0.1:41100 не прошёл DNS-проверку; его доступность не подтверждена."})
    elif not capabilities["localResolver"].get("tcpDiagnosticOk"):
        warnings.append({"code": "local-resolver-tcp", "message": "Локальный резолвер доступен по UDP. DNS-проверка TCP/41100 не пройдена; она диагностическая и не блокирует включение."})
    if not capabilities["systemFallback"]["ok"]:
        warnings.append({
            "code": "system-fallback-not-tested" if capabilities["systemFallback"].get("state") == "not-tested" else "system-fallback",
            "message": capabilities["systemFallback"]["message"],
        })
    elif not capabilities["systemFallback"].get("tcpDiagnosticOk"):
        warnings.append({"code": "system-fallback-tcp", "message": "Системный DNS-резерв доступен по UDP. DNS-проверка TCP/53 не пройдена; она диагностическая и не блокирует включение."})
    return warnings


def preview_dns_protection(app_dir, request_data, record_event=True, proposed_text_override=None):
    app_dir = Path(app_dir)
    upstreams = dns_protection_request_upstreams(app_dir, request_data)
    upstreams_need_test = dns_protection_upstreams_need_test(load_dns_protection_runtime(app_dir), request_data, upstreams)
    capabilities = collect_dns_protection_capabilities(
        app_dir, request_data["proxyGroup"], lan_interfaces=request_data.get("lanInterfaces")
    )
    proxy_group = capabilities["selectedProxyGroup"]
    config_text = read_config_text(get_config_path(app_dir))
    revision = config_revision(config_text)
    warnings = []
    proposed_text = None
    whitelist_domains = []
    config_check = {"ok": False, "available": bool(find_mihomo_binary(app_dir)), "message": "Предварительная проверка недоступна"}
    try:
        if not proxy_group:
            raise ValueError("Совместимая прокси-группа Mihomo не обнаружена")
        if request_data.get("whitelistDns"):
            whitelist_domains = get_dns_whitelist_domains(app_dir, config_text)
        proposed_text = proposed_text_override if proposed_text_override is not None else prepare_dns_protection_text(
            config_text,
            capabilities.get("effectiveProxyGroup", proxy_group),
            capabilities["ipv6ClientDns"],
            capabilities["localResolver"]["ok"],
            whitelist_domains,
            upstreams,
        )
        config_check = check_mihomo_config(app_dir, proposed_text)
        if not config_check.get("available"):
            config_check = {**config_check, "ok": False, "message": "Проверка конфигурации Mihomo недоступна"}
    except ValueError as error:
        config_check = {**config_check, "ok": False, "message": str(error)}
        warnings.append({"code": "config-conflict", "message": str(error)})

    confirmations = dns_protection_confirmation_plan(
        request_data["profile"], request_data["confirmations"]
    )
    if request_data["profile"] == "strict":
        warnings.append({
            "code": "strict-unsupported",
            "message": "Строгий режим пока доступен только для предварительного просмотра: настройки провайдера и транзита не будут изменены.",
        })
    if capabilities["ipv6ClientDns"] and not next(
        (item["ok"] for item in capabilities["checks"] if item["id"] == "ip6tables"), False
    ):
        warnings.append({"code": "ipv6-unprotected", "message": "DNS по IPv6 обнаружен, но перехват IPv6 недоступен."})
    warnings.extend(dns_resolver_warnings(capabilities))
    if upstreams_need_test and request_data["profile"] == "resilient":
        warnings.append({"code": "upstreams-test-required", "message": "Перед включением защиты выполните проверку выбранных основных DNS-серверов без перехвата клиентов."})

    config_ready = bool(proposed_text is not None and config_check.get("ok"))
    result = {
        "ok": config_ready,
        "message": ("Строгий профиль доступен только для просмотра плана." if request_data["profile"] == "strict"
                    else "Проверки пройдены. Можно включить защиту." if capabilities["activationReady"]
                    else "Конфигурация корректна, но включение защиты пока заблокировано.") if config_ready
                   else str(config_check.get("message") or "Проверка конфигурации DNS не пройдена")[-2000:],
        "stage": "preview",
        "mode": get_dns_protection_mode(app_dir),
        "profile": request_data["profile"],
        "whitelistDns": request_data.get("whitelistDns", False),
        "upstreams": upstreams,
        "proxyGroup": proxy_group,
        "effectiveProxyGroup": capabilities.get("effectiveProxyGroup", proxy_group),
        "revision": revision,
        "capabilities": capabilities,
        "canTest": bool(config_ready and capabilities["testReady"] and request_data["profile"] == "resilient"),
        "canActivate": bool(config_ready and capabilities["activationReady"] and request_data["profile"] == "resilient" and not upstreams_need_test),
        "configCheck": config_check,
        "fallback": {
            "preserved": capabilities["systemFallback"]["ok"],
            "ndnproxyPort": 53,
            "providerDns": {**capabilities["routerDns"]["provider"], "changed": False},
            "transitDns": {**capabilities["routerDns"]["transit"], "changed": False},
            "leaseSeconds": DNS_PROTECTION_LEASE_SECONDS,
        },
        "plan": {
            "listener": f":{DNS_PROTECTION_PORT}",
            "enhancedMode": "redir-host",
            "ipv6": capabilities["ipv6ClientDns"],
            "upstreams": upstreams,
            "upstreamRoute": capabilities.get("effectiveProxyGroup", proxy_group),
            "proxyServerResolver": DNS_PROTECTION_PROXY_RESOLVER,
            "localPrivateResolver": capabilities["localResolver"]["ok"],
            "localNames": list(DNS_PROTECTION_LOCAL_NAMES) if capabilities["localResolver"]["ok"] else [],
            "whitelistDns": {"enabled": request_data.get("whitelistDns", False), **dns_whitelist_metadata(whitelist_domains)},
            "providerDnsChange": request_data["profile"] == "strict",
            "transitDnsChange": request_data["profile"] == "strict",
        },
        "confirmations": confirmations,
        "warnings": warnings,
        "exclusions": [
            {"id": "application-doh", "message": "DoH и защищённый DNS внутри приложений не используют порт 53 роутера."},
            {"id": "tailscale-dns", "message": "Устройства с DNS Tailscale могут обходить DNS локальной сети."},
            {"id": "external-dns", "message": "Отказоустойчивый профиль не перехватывает прямые DNS-запросы к внешним адресам. Для этого нужен отдельный строгий режим."},
        ],
    }
    if record_event:
        failed_checks = [item["id"] for item in capabilities["checks"] if item["required"] and not item["ok"]][:32]
        passed = config_ready and not failed_checks
        result["event"] = append_dns_protection_event(
            app_dir,
            "preview" if passed else "preview_failed",
            "Предварительная проверка DNS выполнена" if passed else "Предварительная проверка DNS выявила препятствия для запуска",
            profile=request_data["profile"],
            diagnostics={"failedChecks": failed_checks, "configCheck": dns_config_check_log_summary(config_check)},
        )
        result["events"] = read_dns_protection_events(app_dir)
    return result


def dns_firewall_family_spec(capabilities, ipv6=False):
    return {
        "chain": DNS_PROTECTION_CHAIN6 if ipv6 else DNS_PROTECTION_CHAIN4,
        "set": DNS_PROTECTION_SET6 if ipv6 else DNS_PROTECTION_SET4,
        "family": "inet6" if ipv6 else "inet",
        "addresses": capabilities["addresses"]["ipv6" if ipv6 else "ipv4"],
        "interfaces": capabilities["lanInterfaces"],
    }


def dns_ipset_is_compatible(ipset_binary, set_name, family):
    listed = run_dns_tool(ipset_binary, ["list", set_name])
    if listed["returncode"] != 0:
        return True
    output = listed.get("output", "").casefold()
    return "type: hash:ip" in output and f"family {family}" in output and "timeout" in output


def dns_firewall_redirect_rule(spec, protocol):
    return [
        "-p", protocol, "--dport", "53",
        "-m", "set", "--match-set", spec["set"], "dst",
        "-m", "comment", "--comment", DNS_PROTECTION_COMMENT,
        "-j", "REDIRECT", "--to-ports", str(DNS_PROTECTION_PORT),
    ]


def dns_firewall_jump_rule(spec, interface, protocol):
    return [
        "-i", interface,
        "-p", protocol, "--dport", "53",
        "-m", "comment", "--comment", DNS_PROTECTION_COMMENT,
        "-j", spec["chain"],
    ]


def ensure_dns_firewall_family(ipset_binary, spec):
    binary = spec["binary"]
    if not binary or not ipset_binary:
        return {"ok": False, "message": "Утилиты межсетевого экрана недоступны"}
    if not dns_ipset_is_compatible(ipset_binary, spec["set"], spec["family"]):
        return {"ok": False, "message": f"Конфликт имени набора ipset: {spec['set']}"}
    created_set = run_dns_tool(
        ipset_binary,
        [
            "create",
            spec["set"],
            "hash:ip",
            "family",
            spec["family"],
            "timeout",
            str(DNS_PROTECTION_LEASE_SECONDS),
            "-exist",
        ],
    )
    if not created_set["ok"]:
        return {"ok": False, "message": created_set["message"]}
    cleared_set = run_dns_tool(ipset_binary, ["flush", spec["set"]])
    if not cleared_set["ok"]:
        return {"ok": False, "message": cleared_set["message"]}
    if not dns_chain_is_safe(binary, spec["chain"]):
        return {"ok": False, "message": f"Конфликт имени цепочки межсетевого экрана: {spec['chain']}"}

    chain = run_dns_tool(binary, ["-t", "nat", "-S", spec["chain"]])
    if chain["returncode"] != 0:
        created_chain = run_dns_tool(binary, ["-t", "nat", "-N", spec["chain"]])
        if not created_chain["ok"]:
            return {"ok": False, "message": created_chain["message"]}
    flushed = run_dns_tool(binary, ["-t", "nat", "-F", spec["chain"]])
    if not flushed["ok"]:
        return {"ok": False, "message": flushed["message"]}

    for protocol in ("udp", "tcp"):
        rule = ["-t", "nat", "-A", spec["chain"], *dns_firewall_redirect_rule(spec, protocol)]
        added = run_dns_tool(binary, rule)
        if not added["ok"]:
            return {"ok": False, "message": added["message"]}

    for interface in spec["interfaces"]:
        if not valid_dns_interface_name(interface):
            return {"ok": False, "message": "Некорректный интерфейс локальной сети"}
        for protocol in ("udp", "tcp"):
            rule = dns_firewall_jump_rule(spec, interface, protocol)
            exists = run_dns_tool(binary, ["-t", "nat", "-C", "PREROUTING", *rule])
            if exists["returncode"] == 0:
                continue
            inserted = run_dns_tool(binary, ["-t", "nat", "-I", "PREROUTING", "1", *rule])
            if not inserted["ok"]:
                return {"ok": False, "message": inserted["message"]}
    return {"ok": True}


def ensure_dns_firewall(app_dir, capabilities):
    ipset_binary = find_dns_tool(app_dir, "ipset")
    specs = [
        {
            **dns_firewall_family_spec(capabilities, ipv6=False),
            "binary": find_dns_tool(app_dir, "iptables"),
        }
    ]
    if capabilities["ipv6ClientDns"]:
        specs.append({
            **dns_firewall_family_spec(capabilities, ipv6=True),
            "binary": find_dns_tool(app_dir, "ip6tables"),
        })
    for spec in specs:
        result = ensure_dns_firewall_family(ipset_binary, spec)
        if not result["ok"]:
            remove_dns_firewall(app_dir, {
                "lanInterfaces": capabilities["lanInterfaces"],
                "addresses": capabilities["addresses"],
                "ipv6": capabilities["ipv6ClientDns"],
            })
            return result
    with dns_protection_health_lock:
        dns_protection_health.update({"firewallReady": True, "lastFirewallCheckAt": int(time.time())})
    return {"ok": True}


def dns_firewall_family_state(ipset_binary, spec):
    if not spec["binary"] or not ipset_binary or not spec["interfaces"] or not spec["addresses"]:
        return "unknown"
    listed = run_dns_tool(ipset_binary, ["list", spec["set"]])
    output = listed.get("output", "").casefold()
    if not listed["ok"]:
        return "missing" if listed.get("returncode") == 1 and "does not exist" in output else "unknown"
    if "type: hash:ip" not in output or f"family {spec['family']}" not in output:
        return "unknown"
    chain = run_dns_tool(spec["binary"], ["-t", "nat", "-S", spec["chain"]])
    if not chain["ok"]:
        chain_output = chain.get("output", "").casefold()
        return (
            "missing"
            if chain.get("returncode") == 1 and ("no chain" in chain_output or "does not exist" in chain_output)
            else "unknown"
        )
    for line in chain.get("output", "").splitlines():
        if line.startswith(f"-N {spec['chain']}"):
            continue
        if DNS_PROTECTION_COMMENT not in line:
            return "unknown"
    for protocol in ("udp", "tcp"):
        redirect = run_dns_tool(
            spec["binary"],
            ["-t", "nat", "-C", spec["chain"], *dns_firewall_redirect_rule(spec, protocol)],
        )
        if not redirect["ok"]:
            return "missing" if redirect.get("returncode") == 1 else "unknown"
    for interface in spec["interfaces"]:
        if not valid_dns_interface_name(interface):
            return "unknown"
        for protocol in ("udp", "tcp"):
            jump = run_dns_tool(
                spec["binary"],
                ["-t", "nat", "-C", "PREROUTING", *dns_firewall_jump_rule(spec, interface, protocol)],
            )
            if not jump["ok"]:
                return "missing" if jump.get("returncode") == 1 else "unknown"
    return "installed"


def dns_firewall_installed(app_dir, runtime):
    capabilities = {
        "lanInterfaces": list(runtime.get("lanInterfaces", [])),
        "addresses": {
            "ipv4": list(runtime.get("addresses", {}).get("ipv4", [])),
            "ipv6": list(runtime.get("addresses", {}).get("ipv6", [])),
        },
    }
    ipv6_enabled = bool(runtime.get("ipv6ClientDns", runtime.get("ipv6", False)))
    specs = [{
        **dns_firewall_family_spec(capabilities, ipv6=False),
        "binary": find_dns_tool(app_dir, "iptables"),
    }]
    if ipv6_enabled:
        specs.append({
            **dns_firewall_family_spec(capabilities, ipv6=True),
            "binary": find_dns_tool(app_dir, "ip6tables"),
        })
    ipset_binary = find_dns_tool(app_dir, "ipset")
    family_states = {
        spec["family"]: dns_firewall_family_state(ipset_binary, spec)
        for spec in specs
    }
    states = set(family_states.values())
    if states == {"installed"}:
        state = "installed"
    elif states == {"missing"}:
        state = "missing"
    elif "unknown" in states:
        state = "unknown"
    else:
        state = "partial"
    return {"ok": state == "installed", "state": state, "families": family_states}


def refresh_dns_firewall_lease(app_dir, capabilities):
    ipset_binary = find_dns_tool(app_dir, "ipset")
    families = [(DNS_PROTECTION_SET4, capabilities["addresses"]["ipv4"])]
    if capabilities["ipv6ClientDns"]:
        families.append((DNS_PROTECTION_SET6, capabilities["addresses"]["ipv6"]))
    for set_name, addresses in families:
        if not addresses:
            return {"ok": False, "message": f"Нет адресов для набора {set_name}"}
        for address in addresses:
            try:
                normalized = str(ipaddress.ip_address(address))
            except ValueError:
                return {"ok": False, "message": "Некорректный адрес в разрешении на перехват"}
            result = run_dns_tool(
                ipset_binary,
                ["add", set_name, normalized, "timeout", str(DNS_PROTECTION_LEASE_SECONDS), "-exist"],
            )
            if not result["ok"]:
                return {"ok": False, "message": result["message"]}
    return {"ok": True}


def remove_dns_firewall(app_dir, runtime):
    ipset_binary = find_dns_tool(app_dir, "ipset")
    interfaces = [
        str(item) for item in runtime.get("lanInterfaces", [])
        if valid_dns_interface_name(item)
    ]
    families = [
        (find_dns_tool(app_dir, "iptables"), DNS_PROTECTION_CHAIN4, DNS_PROTECTION_SET4),
        (find_dns_tool(app_dir, "ip6tables"), DNS_PROTECTION_CHAIN6, DNS_PROTECTION_SET6),
    ]
    errors = []
    for binary, chain, set_name in families:
        if ipset_binary:
            flushed_set = run_dns_tool(ipset_binary, ["flush", set_name])
            if flushed_set["returncode"] not in {0, 1}:
                errors.append(flushed_set["message"])
        if not binary:
            continue
        for interface in interfaces:
            for protocol in ("udp", "tcp"):
                rule = [
                    "-i", interface,
                    "-p", protocol, "--dport", "53",
                    "-m", "comment", "--comment", DNS_PROTECTION_COMMENT,
                    "-j", chain,
                ]
                for _ in range(4):
                    exists = run_dns_tool(binary, ["-t", "nat", "-C", "PREROUTING", *rule])
                    if exists["returncode"] != 0:
                        break
                    deleted = run_dns_tool(binary, ["-t", "nat", "-D", "PREROUTING", *rule])
                    if not deleted["ok"]:
                        errors.append(deleted["message"])
                        break
        chain_state = run_dns_tool(binary, ["-t", "nat", "-S", chain])
        if chain_state["returncode"] == 0:
            if not dns_chain_is_safe(binary, chain):
                errors.append(f"Удаление чужой цепочки {chain} запрещено")
                continue
            flushed = run_dns_tool(binary, ["-t", "nat", "-F", chain])
            deleted = run_dns_tool(binary, ["-t", "nat", "-X", chain]) if flushed["ok"] else flushed
            if not deleted["ok"]:
                errors.append(deleted["message"])
        if ipset_binary:
            destroyed = run_dns_tool(ipset_binary, ["destroy", set_name])
            if destroyed["returncode"] not in {0, 1}:
                errors.append(destroyed["message"])
    with dns_protection_health_lock:
        dns_protection_health.update({"firewallReady": False, "leaseHealthy": False})
    return {"ok": not errors, "errors": [item for item in errors if item]}


def dns_capture_lease_state(app_dir, runtime=None):
    runtime = runtime or load_dns_protection_runtime(app_dir)
    ipset_binary = find_dns_tool(app_dir, "ipset")
    if not ipset_binary:
        return {"known": False, "active": None, "complete": False}
    families = [(DNS_PROTECTION_SET4, runtime.get("addresses", {}).get("ipv4", []))]
    if runtime.get("ipv6"):
        families.append((DNS_PROTECTION_SET6, runtime.get("addresses", {}).get("ipv6", [])))
    results = []
    for set_name, addresses in families:
        if not addresses:
            results.append(None)
            continue
        for address in addresses:
            result = run_dns_tool(ipset_binary, ["test", set_name, str(address)])
            if result["returncode"] == 0:
                results.append(True)
                continue
            message = " ".join(
                str(result.get(key, "")) for key in ("output", "message")
            ).casefold()
            explicitly_absent = (
                "is not in set" in message
                or "does not exist" in message
            )
            results.append(False if result["returncode"] == 1 and explicitly_absent else None)
    fully_known = bool(results) and all(item is not None for item in results)
    return {
        "known": fully_known,
        "active": True if any(item is True for item in results) else (False if fully_known else None),
        "complete": fully_known and all(item is True for item in results),
    }


def dns_capture_lease_active(app_dir, runtime=None):
    return dns_capture_lease_state(app_dir, runtime)["active"] is True


def dns_runtime_topology_matches(runtime, interfaces, addresses):
    return (
        bool(interfaces)
        and set(runtime.get("lanInterfaces", [])) == set(interfaces)
        and set(runtime.get("addresses", {}).get("ipv4", [])) == set(addresses.get("ipv4", []))
        and set(runtime.get("addresses", {}).get("ipv6", [])) == set(addresses.get("ipv6", []))
        and bool(runtime.get("ipv6")) == bool(addresses.get("ipv6"))
    )


def get_dns_protection_mode(
    app_dir,
    runtime=None,
    lease_state=None,
    firewall_state=None,
    topology_matches=True,
    managed_matches=None,
    proxy_route_ok=True,
):
    runtime = runtime or load_dns_protection_runtime(app_dir)
    config_text = read_config_text(get_config_path(app_dir))
    managed = has_managed_dns_config(config_text)
    if runtime.get("fallbackPending"):
        lease_state = lease_state or dns_capture_lease_state(app_dir, runtime)
        if not lease_state["known"] or lease_state["active"] is True:
            return "fallback"
    if runtime["requestedMode"] == "active":
        if managed_matches is None:
            managed_matches = (
                bool(runtime.get("managedBlockRevision"))
                and dns_managed_block_revision(config_text) == runtime["managedBlockRevision"]
            )
        lease_state = lease_state or dns_capture_lease_state(app_dir, runtime)
        firewall_state = firewall_state or dns_firewall_installed(app_dir, runtime)
        return "active" if lease_state["complete"] and firewall_state["ok"] and topology_matches and managed_matches and proxy_route_ok else "fallback"
    if runtime["requestedMode"] == "test" and managed:
        return "test"
    return "system"


def get_dns_protection_status(app_dir):
    runtime = load_dns_protection_runtime(app_dir)
    capabilities = collect_dns_protection_capabilities(app_dir, runtime.get("proxyGroup", ""))
    config_text = read_config_text(get_config_path(app_dir))
    capture_state_relevant = runtime["requestedMode"] == "active" or runtime.get("fallbackPending")
    lease_state = dns_capture_lease_state(app_dir, runtime) if capture_state_relevant else None
    firewall_state = dns_firewall_installed(app_dir, runtime) if runtime["requestedMode"] == "active" else None
    topology_matches = dns_runtime_topology_matches(
        runtime,
        capabilities["lanInterfaces"],
        capabilities["addresses"],
    ) if runtime["requestedMode"] == "active" else True
    managed_matches = (
        bool(runtime.get("managedBlockRevision"))
        and dns_managed_block_revision(config_text) == runtime["managedBlockRevision"]
    ) if runtime["requestedMode"] == "active" else True
    mode = get_dns_protection_mode(
        app_dir,
        runtime,
        lease_state,
        firewall_state,
        topology_matches,
        managed_matches,
        capabilities.get("proxyRoute", {"ok": True})["ok"],
    )
    warnings = []
    if capabilities.get("proxyRoute", {}).get("ok") is False:
        warnings.append({"code": "proxy-route", "message": capabilities["proxyRoute"]["message"] +
                         ". Продление перехвата прекращается; оставшийся срок — не более 30 секунд."})
    if mode == "fallback":
        warnings.append({"code": "fail-open", "message": "Защищённый режим не подтверждён полностью. Системный DNS сохранён как резерв; его доступность проверяется отдельно."})
    elif lease_state and not lease_state["complete"]:
        warnings.append({"code": "partial-capture", "message": "Перехват DNS действует только для части обнаруженных адресов роутера."})
    if firewall_state and not firewall_state["ok"]:
        if firewall_state.get("state") == "unknown":
            warnings.append({"code": "firewall-unknown", "message": "Не удалось проверить состояние правил межсетевого экрана MihUI. Переход на системный DNS-резерв не подтверждён."})
        else:
            warnings.append({"code": "firewall-missing", "message": "Правила перехвата DNS MihUI установлены не полностью. Защищённый режим не действует."})
    if runtime["requestedMode"] == "active" and not topology_matches:
        warnings.append({"code": "topology-changed", "message": "Состав или адреса локальных сетей изменились. Разрешение на перехват не продлевается; повторно проверьте настройки и включите защиту."})
    if runtime.get("fallbackPending"):
        warnings.append({"code": "fallback-pending", "message": "Отключение перехвата DNS ещё не завершено или не подтверждено. DNS-служба Mihomo под управлением MihUI сохранена."})
    if runtime["requestedMode"] == "active" and not managed_matches:
        warnings.append({"code": "managed-config-changed", "message": "DNS-блок, управляемый MihUI, изменён. Разрешение на его перехват больше не продлевается."})
    warnings.extend(dns_resolver_warnings(capabilities))
    if capabilities["ipv6ClientDns"] and not next(
        (item["ok"] for item in capabilities["checks"] if item["id"] == "ip6tables"), False
    ):
        warnings.append({"code": "ipv6-unprotected", "message": "IPv6 DNS обнаружен, но защищённый IPv6-путь недоступен."})
    if runtime["whitelistDns"]:
        try:
            current_whitelist = dns_whitelist_metadata(get_dns_whitelist_domains(app_dir, config_text))
            if current_whitelist["hash"] != runtime["whitelistDnsHash"]:
                warnings.append({"code": "whitelist-dns-changed", "message": "Список белых доменов изменился. Повторно примените DNS-настройку; при автоматическом включении временной маршрутизации DNS обновится вместе с ней."})
        except ValueError as error:
            warnings.append({"code": "whitelist-dns-unavailable", "message": str(error) + ". Применённые DNS-правила сохранены."})
    with dns_protection_health_lock:
        health = dict(dns_protection_health)
    return {
        "ok": True,
        "mode": mode,
        "profile": runtime["profile"],
        "whitelistDns": runtime["whitelistDns"],
        "proxyGroup": capabilities["selectedProxyGroup"],
        "effectiveProxyGroup": capabilities.get("effectiveProxyGroup", capabilities["selectedProxyGroup"]),
        "upstreams": runtime["upstreams"],
        "proxyGroups": capabilities["proxyGroups"],
        "smartGroup": get_dns_smart_group_status(app_dir, config_text),
        "revision": config_revision(config_text),
        "runtime": runtime,
        "health": health,
        "capabilities": capabilities,
        "fallback": {
            "preserved": capabilities["systemFallback"]["ok"],
            "active": (
                mode in {"system", "fallback"}
                and capabilities["systemFallback"]["ok"]
                and (not lease_state or (lease_state["known"] and lease_state["active"] is False))
            ),
            "pending": runtime.get("fallbackPending") is True,
            "ndnproxyPort": 53,
            "providerDns": {**capabilities["routerDns"]["provider"], "changed": False},
            "transitDns": {**capabilities["routerDns"]["transit"], "changed": False},
            "leaseSeconds": DNS_PROTECTION_LEASE_SECONDS,
        },
        "warnings": warnings,
        "exclusions": [
            {"id": "application-doh", "message": "DoH и защищённый DNS внутри приложений не используют порт 53 роутера."},
            {"id": "tailscale-dns", "message": "Устройства с DNS Tailscale могут обходить DNS локальной сети."},
            {"id": "external-dns", "message": "Отказоустойчивый профиль не перехватывает прямые DNS-запросы к внешним адресам. Для этого нужен отдельный строгий режим."},
        ],
        "events": read_dns_protection_events(app_dir),
    }


def wait_for_mihomo_dns(ipv6_enabled, attempts=3):
    latest = {"ok": False, "probes": []}
    for attempt in range(max(1, attempts)):
        latest = probe_mihomo_dns_listener(ipv6_enabled)
        if latest["ok"]:
            return latest
        if attempt + 1 < attempts:
            time.sleep(0.25)
    return latest


def rollback_dns_protection_config(app_dir, previous_text, applied_revision):
    return save_checked_config(app_dir, previous_text, expected_revision=applied_revision)


def cleanup_dns_capture_before_config_rollback(app_dir, runtime):
    stopped_runtime = {
        **runtime,
        "requestedMode": "test",
        "fallbackPending": True,
        "updatedAt": int(time.time()),
    }
    save_dns_protection_runtime(app_dir, stopped_runtime)
    firewall = remove_dns_firewall(app_dir, runtime)
    lease_state = dns_capture_lease_state(app_dir, runtime)
    safe = lease_state["known"] and lease_state["active"] is False
    if safe:
        save_dns_protection_runtime(app_dir, {**stopped_runtime, "fallbackPending": False})
    return {
        "ok": bool(safe),
        "safeForRollback": bool(safe),
        "firewall": firewall,
        "lease": lease_state,
        "runtime": {**stopped_runtime, "fallbackPending": not safe},
    }


def dns_runtime_has_capture_scope(runtime):
    addresses = runtime.get("addresses", {})
    return bool(addresses.get("ipv4") or addresses.get("ipv6"))


def pause_active_dns_for_change(app_dir, text, runtime):
    if (runtime["requestedMode"] != "active" or runtime.get("fallbackPending")
            or not runtime.get("managedBlockRevision")
            or dns_managed_block_revision(text) != runtime["managedBlockRevision"]):
        return {"ok": False, "stage": "preflight", "message": "Активный DNS-блок изменён или его владение не подтверждено"}
    capabilities = collect_dns_protection_capabilities(app_dir, runtime["proxyGroup"], lan_interfaces=runtime["lanInterfaces"])
    lease = dns_capture_lease_state(app_dir, runtime)
    firewall = dns_firewall_installed(app_dir, runtime)
    if (not capabilities["activationReady"] or capabilities["ipv6ClientDns"] != runtime["ipv6"]
            or not dns_runtime_topology_matches(runtime, capabilities["lanInterfaces"], capabilities["addresses"])
            or not lease["known"] or not lease["complete"] or not firewall["ok"]):
        return {"ok": False, "stage": "preflight", "message": "Действующий DNS-перехват, его LAN-сегменты или системный резерв не подтверждены"}
    if runtime["whitelistDns"]:
        metadata = dns_whitelist_metadata(get_dns_whitelist_domains(app_dir, text))
        if metadata != {"count": runtime["whitelistDnsCount"], "hash": runtime["whitelistDnsHash"]}:
            return {"ok": False, "stage": "preflight", "message": "Список DNS белых доменов изменился. Сначала обновите настройки DNS"}
    if not probe_mihomo_dns_listener(runtime["ipv6"])["ok"]:
        return {"ok": False, "stage": "preflight", "message": "Текущий активный DNS не прошёл проверку. Вернитесь к системному DNS"}
    stopped = {**runtime, "requestedMode": "system", "fallbackPending": True, "updatedAt": int(time.time())}
    try:
        save_dns_protection_runtime(app_dir, stopped)
        removed = remove_dns_firewall(app_dir, runtime)
        lease = dns_capture_lease_state(app_dir, runtime)
        if not lease["known"] or lease["active"] is not False:
            return {"ok": False, "stage": "firewall", "mode": "fallback", "suspended": True,
                    "runtime": stopped, "message": "Отключение действующего DNS-перехвата не подтверждено", "firewall": removed}
        save_dns_protection_runtime(app_dir, {**stopped, "fallbackPending": False})
    except Exception as error:
        return {"ok": False, "stage": "firewall", "suspended": True, "message": f"Отключение DNS-перехвата прервано: {str(error)[:300]}"}
    return {"ok": True, "suspended": True}


def restore_active_dns_after_change(app_dir, text, runtime, expected_revision, config_applied=False):
    outcome = {"ok": False, "mode": "system", "proxyGroup": runtime["proxyGroup"]}
    try:
        cleanup = cleanup_dns_capture_before_config_rollback(app_dir, runtime)
        stopped = {**runtime, "requestedMode": "system", "fallbackPending": not cleanup["safeForRollback"], "updatedAt": int(time.time())}
        save_dns_protection_runtime(app_dir, stopped)
        outcome.update(runtime=stopped, mode="fallback" if stopped["fallbackPending"] else "system", cleanup=cleanup)
        if not cleanup["safeForRollback"]:
            outcome["message"] = "Не удалось подтвердить отключение перехвата; системный резерв ещё не подтверждён"
            return outcome
        current_text = read_config_text(get_config_path(app_dir))
        current_revision = config_revision(current_text)
        outcome["revision"] = current_revision
        if current_revision not in {expected_revision, config_revision(text)}:
            outcome["message"] = "Конфигурация изменилась во время операции; автоматическое восстановление остановлено"
            return outcome
        if current_text != text or not config_applied:
            saved = save_checked_config(app_dir, text, expected_revision=current_revision)
            outcome["config"] = saved
            if not saved.get("ok") or not saved.get("applied"):
                outcome["message"] = "Не удалось подтвердить применение прежней DNS-конфигурации"
                outcome["revision"] = saved.get("revision", current_revision)
                return outcome
        outcome.update(text=text, revision=config_revision(text))
        capabilities = collect_dns_protection_capabilities(app_dir, runtime["proxyGroup"], lan_interfaces=runtime["lanInterfaces"])
        if (not capabilities["activationReady"] or capabilities["ipv6ClientDns"] != runtime["ipv6"]
                or not dns_runtime_topology_matches(runtime, capabilities["lanInterfaces"], capabilities["addresses"])
                or dns_managed_block_revision(text) != runtime["managedBlockRevision"]):
            outcome["message"] = "Прежний DNS-маршрут или его LAN-сегменты не прошли проверку"
            return outcome
        probe = wait_for_mihomo_dns(runtime["ipv6"])
        outcome["probe"] = probe
        if not probe["ok"]:
            outcome["message"] = "Прежний DNS не ответил после восстановления; действует системный DNS"
            return outcome
        firewall = ensure_dns_firewall(app_dir, capabilities)
        lease = refresh_dns_firewall_lease(app_dir, capabilities) if firewall["ok"] else {"ok": False}
        outcome.update(firewall=firewall, lease=lease)
        confirmed = dns_capture_lease_state(app_dir, runtime) if firewall["ok"] and lease["ok"] else {"known": False}
        if not firewall["ok"] or not lease["ok"] or not confirmed["known"] or not confirmed.get("complete") or not dns_firewall_installed(app_dir, runtime)["ok"]:
            cleanup = cleanup_dns_capture_before_config_rollback(app_dir, runtime)
            stopped.update(fallbackPending=not cleanup["safeForRollback"])
            save_dns_protection_runtime(app_dir, stopped)
            outcome.update(runtime=stopped, mode="fallback" if stopped["fallbackPending"] else "system", cleanup=cleanup,
                           message="Не удалось восстановить прежний DNS-перехват")
            return outcome
        restored = {**runtime, "requestedMode": "active", "fallbackPending": False,
                    "managedRevision": outcome["revision"], "updatedAt": int(time.time())}
        save_dns_protection_runtime(app_dir, restored)
        with dns_protection_health_lock:
            dns_protection_health.update(leaseHealthy=True, firewallReady=True, lastProbeAt=int(time.time()), consecutiveFailures=0,
                                         message="Прежний защищённый DNS восстановлен")
        outcome.update(ok=True, mode="active", runtime=restored, message="Прежний защищённый DNS восстановлен")
    except Exception as error:
        outcome["message"] = f"Восстановление прежнего DNS не подтверждено: {str(error)[:300]}"
        try:
            cleanup = cleanup_dns_capture_before_config_rollback(app_dir, runtime)
            pending = not cleanup["safeForRollback"]
            outcome["cleanup"] = cleanup
        except Exception:
            pending = True
        stopped = {**runtime, "requestedMode": "system", "fallbackPending": pending, "updatedAt": int(time.time())}
        save_dns_protection_runtime(app_dir, stopped)
        outcome.update(mode="fallback" if pending else "system", runtime=stopped)
    finally:
        if not outcome["ok"]:
            with dns_protection_health_lock:
                dns_protection_health.update(leaseHealthy=False, firewallReady=False, message=outcome.get("message", "Действует системный DNS"))
    return outcome


def dns_change_failure(result, restoration):
    return {**result, **{key: restoration[key] for key in ("mode", "runtime", "proxyGroup", "revision", "text") if key in restoration},
            "ok": False, "restoration": restoration,
            "message": str(result.get("message") or "Изменение DNS не выполнено") + ". " + restoration["message"]}


def prepare_dns_group_switch_text(text, old_group, new_group, upstreams=None):
    upstreams = validate_dns_protection_upstreams(list(DNS_PROTECTION_UPSTREAMS) if upstreams is None else upstreams)
    lines, managed_range = dns_protection_managed_range(text)
    if not managed_range:
        raise ValueError("DNS-блок MihUI не найден")
    changed = 0
    for index in range(*managed_range):
        for url in upstreams:
            old = yaml_single_quote(f"{url}#{old_group}")
            if lines[index].strip() == f"- {old}":
                lines[index] = lines[index].replace(old, yaml_single_quote(f"{url}#{new_group}"), 1)
                changed += 1
    if changed != len(upstreams):
        raise ValueError("Маршрут основных DNS-серверов не совпадает с сохранённой группой")
    return "".join(lines)


def switch_dns_proxy_group(app_dir, request_data):
    with dns_protection_lock, whitelist_monitor_lock, config_write_lock:
        text = read_config_text(get_config_path(app_dir))
        revision = config_revision(text)
        runtime = load_dns_protection_runtime(app_dir)
        if request_data["expectedRevision"] != revision:
            return {"ok": False, "stage": "conflict", "currentRevision": revision, "message": "Конфигурация изменилась после загрузки настроек DNS"}
        if runtime["requestedMode"] != "active" or runtime.get("fallbackPending"):
            return {"ok": False, "stage": "preflight", "message": "Смена группы доступна только при работающем защищённом DNS"}
        retained = {**request_data, "action": "activate", "profile": runtime["profile"], "whitelistDns": runtime["whitelistDns"],
                    "upstreams": runtime["upstreams"], "lanInterfaces": runtime["lanInterfaces"], "confirmations": {}}
        try:
            proposed = prepare_dns_group_switch_text(text,
                effective_dns_proxy_group(text, runtime["proxyGroup"]),
                effective_dns_proxy_group(text, request_data["proxyGroup"]), runtime["upstreams"])
            preview = preview_dns_protection(app_dir, retained, record_event=False, proposed_text_override=proposed)
            if not preview["canActivate"]:
                return {"ok": False, "stage": "preflight", "message": "Новая DNS-группа не прошла предварительную проверку", "preview": preview}
            paused = pause_active_dns_for_change(app_dir, text, runtime)
        except Exception as error:
            paused = {"ok": False, "stage": "preflight", "message": str(error)[:300]}
        if not paused["ok"]:
            if paused.get("suspended"):
                return dns_change_failure(paused, restore_active_dns_after_change(app_dir, text, runtime, revision))
            return paused
        try:
            result = apply_dns_protection_action(app_dir, retained, _locks_held=True, _proposed_text=proposed, _retained_runtime=runtime)
            if result.get("ok"):
                lease = dns_capture_lease_state(app_dir, result["runtime"])
                if not lease["known"] or not lease["complete"] or not dns_firewall_installed(app_dir, result["runtime"])["ok"]:
                    raise RuntimeError("Новый DNS-перехват не подтверждён после применения")
                next_runtime = {**runtime, "proxyGroup": request_data["proxyGroup"], "managedRevision": result["revision"],
                                "managedBlockRevision": dns_managed_block_revision(proposed), "updatedAt": int(time.time())}
                save_dns_protection_runtime(app_dir, next_runtime)
                return {**result, "mode": "active", "runtime": next_runtime, "text": proposed}
        except Exception as error:
            result = {"ok": False, "stage": "apply", "message": f"Смена DNS-группы прервана: {str(error)[:300]}"}
        expected = result.get("revision", config_revision(proposed))
        return dns_change_failure(result, restore_active_dns_after_change(app_dir, text, runtime, expected))


@contextmanager
def suspend_dns_capture(app_dir, resume=True):
    with dns_protection_lock:
        runtime = load_dns_protection_runtime(app_dir)
        if runtime["requestedMode"] == "active" or runtime.get("fallbackPending"):
            lan = discover_dns_lan_addresses(app_dir, lan_interfaces=runtime["lanInterfaces"])
            if not lan["ok"] or not probe_system_dns_fallback(lan.get("bindings", []))["ok"]:
                raise RuntimeError("Остановка ядра отменена: системный резерв DNS не подтверждён")
            save_dns_protection_runtime(app_dir, {**runtime, "fallbackPending": True,
                                       "requestedMode": runtime["requestedMode"] if resume else "test",
                                       "updatedAt": int(time.time())})
            remove_dns_firewall(app_dir, runtime)
            lease = dns_capture_lease_state(app_dir, runtime)
            if not lease["known"] or lease["active"] is not False:
                raise RuntimeError("Остановка ядра отменена: отключение перехвата DNS не подтверждено")
        yield


def apply_dns_system_mode(app_dir, request_data, current_text, runtime):
    stopped_runtime = {
        **runtime,
        "requestedMode": "system",
        "fallbackPending": dns_runtime_has_capture_scope(runtime),
        "updatedAt": int(time.time()),
    }
    save_dns_protection_runtime(app_dir, stopped_runtime)
    firewall = remove_dns_firewall(app_dir, runtime)
    lease_state = dns_capture_lease_state(app_dir, runtime)
    if dns_runtime_has_capture_scope(runtime) and (
        not lease_state["known"] or lease_state["active"] is True
    ):
        return {
            "ok": False,
            "stage": "firewall",
            "mode": "fallback",
            "message": "Не удалось подтвердить отключение перехвата. DNS-служба Mihomo сохранена до истечения срока действия перехвата",
            "firewall": firewall,
            "fallbackPending": True,
            "runtime": stopped_runtime,
        }
    save_dns_protection_runtime(app_dir, {**stopped_runtime, "fallbackPending": False})
    cleared_runtime = {**stopped_runtime, "fallbackPending": False}
    current_revision = config_revision(current_text)
    if request_data["expectedRevision"] != current_revision:
        event = append_dns_protection_event(
            app_dir,
            "fallback",
            "Перехват DNS отключён; управляемый блок не удалён из-за новой ревизии конфигурации",
            profile="resilient",
        )
        return {
            "ok": False,
            "stage": "conflict",
            "mode": "system",
            "captureDisabled": True,
            "currentRevision": current_revision,
            "message": "Перехват отключён, но конфигурация изменилась после загрузки настроек DNS",
            "firewall": firewall,
            "runtime": cleared_runtime,
            "event": event,
        }
    restored_text = remove_dns_protection_text(current_text)
    if restored_text != current_text:
        saved = save_checked_config(
            app_dir,
            restored_text,
            expected_revision=config_revision(current_text),
        )
        if not saved.get("ok") or not saved.get("applied"):
            return {**saved, "ok": False, "stage": saved.get("stage", "apply")}
        revision = saved["revision"]
    else:
        revision = config_revision(current_text)
    final_runtime = default_dns_protection_runtime()
    final_runtime.update({"upstreams": runtime["upstreams"], "updatedAt": int(time.time())})
    save_dns_protection_runtime(app_dir, final_runtime)
    event = append_dns_protection_event(app_dir, "system", "Системный DNS восстановлен", profile="resilient")
    return {"ok": True, "mode": "system", "revision": revision, "upstreams": final_runtime["upstreams"],
            "runtime": final_runtime, "firewall": firewall, "event": event}


def apply_dns_protection_action(app_dir, request_data, _locks_held=False, _proposed_text=None, _retained_runtime=None):
    app_dir = Path(app_dir)
    if request_data["action"] == "switch":
        return switch_dns_proxy_group(app_dir, request_data)
    with ExitStack() as locks:
        if not _locks_held:
            for lock in (dns_protection_lock, whitelist_monitor_lock, config_write_lock):
                locks.enter_context(lock)
        config_path = get_config_path(app_dir)
        current_text = read_config_text(config_path)
        current_revision = config_revision(current_text)
        runtime = load_dns_protection_runtime(app_dir)
        if request_data["action"] == "system":
            return apply_dns_system_mode(app_dir, request_data, current_text, runtime)
        if runtime.get("fallbackPending"):
            pending_lease = dns_capture_lease_state(app_dir, runtime)
            if not pending_lease["known"] or pending_lease["active"] is True:
                return {
                    "ok": False,
                    "stage": "preflight",
                    "mode": "fallback",
                    "message": "Отключение предыдущего перехвата DNS ещё не завершено",
                    "fallbackPending": True,
                    "runtime": runtime,
                    "lease": pending_lease,
                }
            runtime = {**runtime, "fallbackPending": False, "updatedAt": int(time.time())}
            save_dns_protection_runtime(app_dir, runtime)
        if request_data["expectedRevision"] != current_revision:
            return {
                "ok": False,
                "stage": "conflict",
                "message": "Конфигурация изменилась после загрузки настроек DNS",
                "currentRevision": current_revision,
            }

        upstreams = dns_protection_request_upstreams(app_dir, request_data)
        if runtime["requestedMode"] == "active" and upstreams != runtime["upstreams"]:
            return {"ok": False, "stage": "preflight",
                    "message": "Для изменения основных DNS-серверов сначала верните системный DNS, затем выполните проверку"}
        if (request_data["action"] == "activate" and _retained_runtime is None
                and dns_protection_upstreams_need_test(runtime, request_data, upstreams)):
            return {"ok": False, "stage": "preflight",
                    "message": "Сначала выполните проверку выбранных основных DNS-серверов без перехвата клиентов"}

        if request_data["profile"] == "strict":
            confirmations = dns_protection_confirmation_plan("strict", request_data["confirmations"])
            missing = [item["id"] for item in confirmations if not item["confirmed"]]
            if missing:
                return {
                    "ok": False,
                    "stage": "validation",
                    "message": "Для строгого режима необходимо явно подтвердить все изменения",
                    "missingConfirmations": missing,
                }
            return {
                "ok": False,
                "stage": "unsupported",
                "message": "Строгий режим пока не включается автоматически. Настройки DNS провайдера и транзитных запросов не изменены",
            }

        preview = preview_dns_protection(app_dir, request_data, record_event=False, proposed_text_override=_proposed_text) if _proposed_text is not None else preview_dns_protection(app_dir, request_data, record_event=False)
        capabilities = preview["capabilities"]
        if _retained_runtime is not None and (
                capabilities["ipv6ClientDns"] != _retained_runtime["ipv6"]
                or not dns_runtime_topology_matches(_retained_runtime, capabilities["lanInterfaces"], capabilities["addresses"])):
            return {"ok": False, "stage": "preflight", "message": "LAN-сегменты или IPv6 изменились во время смены DNS-группы"}
        if _retained_runtime is not None and _retained_runtime["whitelistDns"] and (
                {key: preview["plan"]["whitelistDns"][key] for key in ("count", "hash")}
                != {"count": _retained_runtime["whitelistDnsCount"], "hash": _retained_runtime["whitelistDnsHash"]}):
            return {"ok": False, "stage": "preflight", "message": "Список DNS белых доменов изменился во время смены группы"}
        readiness_key = "testReady" if request_data["action"] == "test" else "activationReady"
        if not preview["ok"] or not capabilities[readiness_key]:
            event = append_dns_protection_event(
                app_dir, "preflight_failed", "Запуск DNS остановлен предварительной проверкой",
                diagnostics={
                    "failedChecks": [item["id"] for item in capabilities["checks"] if item["required"] and not item["ok"]][:32],
                    "configCheck": dns_config_check_log_summary(preview["configCheck"]),
                },
            )
            return {
                "ok": False,
                "stage": "preflight",
                "message": preview["message"] if not preview["ok"] else "Предварительная проверка DNS не пройдена",
                "preview": preview,
                "event": event,
                "events": read_dns_protection_events(app_dir),
            }

        whitelist_domains = []
        if request_data.get("whitelistDns"):
            try:
                whitelist_domains = get_dns_whitelist_domains(app_dir, current_text)
                if dns_whitelist_metadata(whitelist_domains) != {
                    key: preview["plan"]["whitelistDns"][key] for key in ("count", "hash")
                }:
                    raise ValueError("Белый список изменился во время проверки. Повторите проверку DNS")
            except ValueError as error:
                return {"ok": False, "stage": "preflight", "message": str(error)}

        if runtime["requestedMode"] == "active":
            stopped_runtime = {
                **runtime,
                "requestedMode": "system",
                "fallbackPending": True,
                "updatedAt": int(time.time()),
            }
            save_dns_protection_runtime(app_dir, stopped_runtime)
            removed = remove_dns_firewall(app_dir, runtime)
            lease_state = dns_capture_lease_state(app_dir, runtime)
            if not lease_state["known"] or lease_state["active"] is True:
                return {
                    "ok": False,
                    "stage": "firewall",
                    "mode": "fallback",
                    "message": "Не удалось подтвердить отключение действующего перехвата",
                    "firewall": removed,
                    "fallbackPending": True,
                    "runtime": stopped_runtime,
                }
            runtime = {**stopped_runtime, "fallbackPending": False}
            save_dns_protection_runtime(app_dir, runtime)

        proposed_text = _proposed_text if _proposed_text is not None else prepare_dns_protection_text(
            current_text,
            preview["proxyGroup"],
            capabilities["ipv6ClientDns"],
            capabilities["localResolver"]["ok"],
            whitelist_domains,
            upstreams,
        )
        saved = save_checked_config(app_dir, proposed_text, expected_revision=current_revision)
        if not saved.get("ok") or not saved.get("applied"):
            return {**saved, "ok": False, "stage": saved.get("stage", "apply")}

        probe = wait_for_mihomo_dns(capabilities["ipv6ClientDns"])
        if not probe["ok"]:
            rollback = rollback_dns_protection_config(app_dir, current_text, saved["revision"])
            return {
                "ok": False,
                "stage": "probe",
                "message": "DNS-служба Mihomo не прошла сквозную проверку запросов по UDP/TCP",
                "probe": probe,
                "rollback": rollback,
                "revision": rollback.get("revision", saved["revision"]),
            }

        next_runtime = {
            **default_dns_protection_runtime(),
            "requestedMode": "test",
            "profile": "resilient",
            "proxyGroup": preview["proxyGroup"],
            "upstreams": upstreams,
            "whitelistDns": request_data.get("whitelistDns", False),
            "whitelistDnsHash": dns_whitelist_metadata(whitelist_domains)["hash"],
            "whitelistDnsCount": len(whitelist_domains),
            "managedRevision": saved["revision"],
            "managedBlockRevision": dns_managed_block_revision(proposed_text),
            "ipv6": capabilities["ipv6ClientDns"],
            "lanInterfaces": capabilities["lanInterfaces"],
            "addresses": capabilities["addresses"],
            "updatedAt": int(time.time()),
        }
        if request_data["action"] == "activate":
            firewall = ensure_dns_firewall(app_dir, capabilities)
            if not firewall["ok"]:
                cleanup = cleanup_dns_capture_before_config_rollback(app_dir, next_runtime)
                if cleanup["safeForRollback"]:
                    rollback = rollback_dns_protection_config(app_dir, current_text, saved["revision"])
                    revision = rollback.get("revision", saved["revision"])
                else:
                    rollback = {"ok": False, "applied": False, "message": "DNS-служба Mihomo сохранена до истечения срока действия перехвата"}
                    revision = saved["revision"]
                return {
                    "ok": False,
                    "stage": "firewall",
                    "mode": "fallback" if not cleanup["safeForRollback"] else "system",
                    "message": firewall["message"],
                    "cleanup": cleanup,
                    "rollback": rollback,
                    "revision": revision,
                    "fallbackPending": not cleanup["safeForRollback"],
                    "runtime": cleanup["runtime"],
                }
            lease = refresh_dns_firewall_lease(app_dir, capabilities)
            if not lease["ok"]:
                cleanup = cleanup_dns_capture_before_config_rollback(app_dir, next_runtime)
                if cleanup["safeForRollback"]:
                    rollback = rollback_dns_protection_config(app_dir, current_text, saved["revision"])
                    revision = rollback.get("revision", saved["revision"])
                else:
                    rollback = {"ok": False, "applied": False, "message": "DNS-служба Mihomo сохранена до истечения срока действия перехвата"}
                    revision = saved["revision"]
                return {
                    "ok": False,
                    "stage": "firewall",
                    "mode": "fallback" if not cleanup["safeForRollback"] else "system",
                    "message": lease["message"],
                    "cleanup": cleanup,
                    "rollback": rollback,
                    "revision": revision,
                    "fallbackPending": not cleanup["safeForRollback"],
                    "runtime": cleanup["runtime"],
                }
            next_runtime["requestedMode"] = "active"
            with dns_protection_health_lock:
                dns_protection_health.update({
                    "firewallReady": True,
                    "leaseHealthy": True,
                    "lastProbeAt": int(time.time()),
                    "consecutiveFailures": 0,
                    "message": "DNS-служба Mihomo работает",
                })
        save_dns_protection_runtime(app_dir, next_runtime)
        event = append_dns_protection_event(
            app_dir,
            next_runtime["requestedMode"],
            "Защищённый DNS включён" if next_runtime["requestedMode"] == "active" else "Mihomo DNS проверен без перехвата клиентов",
            profile="resilient",
            proxyGroup=preview["proxyGroup"],
            whitelistDns=next_runtime["whitelistDns"],
            whitelistDnsCount=len(whitelist_domains),
            ipv6=capabilities["ipv6ClientDns"],
        )
        return {
            "ok": True,
            "mode": next_runtime["requestedMode"],
            "profile": "resilient",
            "whitelistDns": next_runtime["whitelistDns"],
            "proxyGroup": preview["proxyGroup"],
            "effectiveProxyGroup": capabilities.get("effectiveProxyGroup", preview["proxyGroup"]),
            "upstreams": upstreams,
            "revision": saved["revision"],
            "capabilities": capabilities,
            "warnings": [item for item in preview["warnings"] if item.get("code") != "upstreams-test-required"],
            "plan": preview["plan"],
            "configCheck": preview["configCheck"],
            "canTest": preview["canTest"],
            "canActivate": bool(capabilities["activationReady"] and request_data["profile"] == "resilient"),
            "runtime": next_runtime,
            "probe": probe,
            "fallback": preview["fallback"],
            "event": event,
        }


def run_dns_protection_lease_cycle(app_dir):
    runtime = load_dns_protection_runtime(app_dir)
    if runtime.get("fallbackPending"):
        lease_state = dns_capture_lease_state(app_dir, runtime)
        if lease_state["known"] and lease_state["active"] is False:
            save_dns_protection_runtime(
                app_dir,
                {**runtime, "fallbackPending": False, "updatedAt": int(time.time())},
            )
            append_dns_protection_event(
                app_dir,
                "fallback_ready",
                "Подтверждено отключение перехвата DNS. Доступность системного DNS проверяется отдельно",
            )
        return
    if runtime["requestedMode"] != "active":
        return
    config_text = read_config_text(get_config_path(app_dir))
    managed_block_revision = dns_managed_block_revision(config_text)
    if not runtime.get("managedBlockRevision") or managed_block_revision != runtime["managedBlockRevision"]:
        with dns_protection_health_lock:
            dns_protection_health.update({"leaseHealthy": False, "message": "DNS-блок, управляемый MihUI, изменён или отсутствует"})
        return
    lan = discover_dns_lan_addresses(app_dir, lan_interfaces=runtime["lanInterfaces"])
    if not lan["ok"] or not dns_runtime_topology_matches(
        runtime,
        lan["interfaces"],
        {"ipv4": lan["ipv4"], "ipv6": lan["ipv6"]},
    ):
        with dns_protection_health_lock:
            dns_protection_health.update({"leaseHealthy": False, "message": "Состав или адреса локальных сетей изменились либо недоступны"})
        return

    runtime_capabilities = {
        "ipv6ClientDns": bool(runtime["ipv6"]),
        "lanInterfaces": list(runtime["lanInterfaces"]),
        "addresses": {
            "ipv4": list(runtime["addresses"].get("ipv4", [])),
            "ipv6": list(runtime["addresses"].get("ipv6", [])),
        },
    }
    groups = get_dns_proxy_groups(app_dir)
    proxy_route = check_dns_proxy_route(groups.get("proxies", {}), effective_dns_proxy_group(config_text, runtime["proxyGroup"]))
    probe = probe_mihomo_dns_listener(runtime_capabilities["ipv6ClientDns"], timeout_ms=1800) if proxy_route["ok"] else {"ok": False}
    firewall_state = None
    failed_checks = []
    if not proxy_route["ok"]:
        lease = {"ok": False, "message": groups.get("message") or proxy_route["message"]}
    elif not probe["ok"]:
        lease = {"ok": False, "message": "Проверка DNS не пройдена"}
    else:
        firewall_state = dns_firewall_installed(app_dir, runtime)
        with dns_protection_health_lock:
            dns_protection_health.update({
                "firewallReady": firewall_state["ok"],
                "lastFirewallCheckAt": int(time.time()),
            })
        capabilities = runtime_capabilities
        if not firewall_state["ok"]:
            capabilities = collect_dns_protection_capabilities(app_dir, runtime["proxyGroup"])
            failed_checks = [check for check in capabilities.get("checks", []) if check.get("required") and not check.get("ok")]
        with config_write_lock:
            current_block_revision = dns_managed_block_revision(
                read_config_text(get_config_path(app_dir))
            )
            if current_block_revision != runtime["managedBlockRevision"]:
                lease = {"ok": False, "message": "DNS-блок, управляемый MihUI, изменился во время проверки работоспособности"}
            elif not firewall_state["ok"] and not capabilities["activationReady"]:
                lease = {"ok": False, "message": "Предварительная проверка DNS больше не проходит"}
            elif not firewall_state["ok"]:
                firewall = ensure_dns_firewall(app_dir, capabilities)
                lease = (
                    refresh_dns_firewall_lease(app_dir, capabilities)
                    if firewall["ok"]
                    else {"ok": False, "message": firewall["message"]}
                )
            else:
                lease = refresh_dns_firewall_lease(app_dir, capabilities)
        if not lease["ok"]:
            with dns_protection_health_lock:
                dns_protection_health["firewallReady"] = False

    now = int(time.time())
    message = "DNS-служба Mihomo работает" if lease["ok"] else lease.get("message", "Не удалось продлить разрешение на перехват DNS")
    with dns_protection_health_lock:
        previous_healthy = dns_protection_health["leaseHealthy"]
        failures = 0 if lease["ok"] else int(dns_protection_health["consecutiveFailures"] or 0) + 1
        dns_protection_health.update({
            "leaseHealthy": lease["ok"],
            "lastProbeAt": now,
            "consecutiveFailures": failures,
            "message": message,
        })
    if previous_healthy != lease["ok"]:
        append_dns_protection_event(
            app_dir,
            "lease_recovered" if lease["ok"] else "lease_degraded",
            "Разрешение на перехват DNS восстановлено" if lease["ok"] else "Разрешение на перехват DNS больше не продлевается. После истечения его срока новые запросы пойдут к системному DNS; доступность резерва проверяется отдельно",
            ok=lease["ok"],
            proxyGroup=runtime["proxyGroup"],
            consecutiveFailures=failures,
            diagnostics={
                "reason": message,
                "proxyApi": {"ok": groups["ok"], "message": groups.get("message", "")},
                "proxyRoute": proxy_route,
                "dnsProbe": probe if proxy_route["ok"] else None,
                "firewall": firewall_state,
                "failedChecks": failed_checks,
                "lease": lease,
            },
        )


def dns_protection_worker(app_dir):
    while True:
        time.sleep(DNS_PROTECTION_REFRESH_SECONDS)
        with dns_protection_lock:
            try:
                run_dns_protection_lease_cycle(Path(app_dir))
            except Exception as error:
                with dns_protection_health_lock:
                    dns_protection_health.update({"leaseHealthy": False, "message": str(error)[:300]})


def initialize_dns_protection(app_dir):
    operation = get_dns_operation(app_dir)
    if operation and operation.get("running"):
        write_json_atomic(dns_operation_path(app_dir), {**operation, "running": False,
            "finishedAt": int(time.time()), "body": {"ok": False, "uncertain": True,
            "message": "Панель перезапущена во время операции DNS; проверьте текущее состояние"}})
    thread = threading.Thread(
        target=dns_protection_worker,
        args=(Path(app_dir),),
        daemon=True,
    )
    thread.start()


def discover_observation_resolvers(directory=Path("/var")):
    """Read firmware-generated ports; finding a file is not a health check."""
    candidates = {}
    unreadable = 0
    for path in sorted(Path(directory).glob("ndnproxy_*.conf"))[:32]:
        try:
            with path.open(encoding="utf-8", errors="replace") as handle:
                text = handle.read(131072)
        except OSError:
            unreadable += 1
            continue
        match = re.search(r"^\s*dns_udp_port\s*=\s*(\d{1,5})\s*(?:#.*)?$", text, re.MULTILINE)
        port = int(match.group(1)) if match else 0
        if 1 <= port <= 65535 and port not in {53, DNS_PROTECTION_PORT}:
            candidates.setdefault(port, []).append(path.name)
    return {
        "candidates": [{"address": "127.0.0.1", "port": port, "sources": sources}
                       for port, sources in sorted(candidates.items())],
        "unreadableFiles": unreadable,
    }


def read_observation_dns_name(packet, offset):
    labels, visited, end = [], set(), None
    while True:
        if offset in visited or len(visited) >= 128 or offset >= len(packet):
            raise ValueError("Повреждённое DNS-имя")
        visited.add(offset)
        size = packet[offset]
        if size & 0xC0 == 0xC0:
            if offset + 1 >= len(packet):
                raise ValueError("Оборванный указатель DNS")
            if end is None:
                end = offset + 2
            offset = ((size & 0x3F) << 8) | packet[offset + 1]
            continue
        if size > 63 or offset + 1 + size > len(packet):
            raise ValueError("Некорректная длина DNS-имени")
        offset += 1
        if not size:
            return ".".join(labels).lower(), end if end is not None else offset
        labels.append(packet[offset:offset + size].decode("ascii"))
        if sum(len(label) + 1 for label in labels) > 254:
            raise ValueError("Слишком длинное DNS-имя")
        offset += size


def parse_observation_dns_response(packet, query_id, name, qtype):
    result = parse_dns_response(packet, query_id)
    if result["questionCount"] != 1 or result["answerCount"] > 128:
        raise ValueError("Неожиданное количество записей DNS")
    if struct.unpack_from("!H", packet, 2)[0] & 0x7800:
        raise ValueError("Неожиданный тип DNS-ответа")
    question, offset = read_observation_dns_name(packet, 12)
    if offset + 4 > len(packet) or question != name or struct.unpack_from("!HH", packet, offset) != (qtype, 1):
        raise ValueError("DNS-ответ относится к другому запросу")
    offset += 4
    records, aliases = [], {}
    for _ in range(result["answerCount"]):
        owner, offset = read_observation_dns_name(packet, offset)
        if offset + 10 > len(packet):
            raise ValueError("Оборванная запись DNS")
        kind, klass, _, size = struct.unpack_from("!HHIH", packet, offset)
        offset += 10
        end = offset + size
        if end > len(packet):
            raise ValueError("Оборванные данные DNS")
        if klass == 1:
            if kind in {1, 28} and size == (4 if kind == 1 else 16):
                records.append((owner, kind, str(ipaddress.ip_address(packet[offset:end]))))
            elif kind == 5:
                alias, consumed = read_observation_dns_name(packet, offset)
                if consumed != end:
                    raise ValueError("Некорректная запись CNAME")
                aliases[owner] = alias
        offset = end
    owners = {name}
    for _ in range(128):
        expanded = owners | {aliases[owner] for owner in owners if owner in aliases}
        if expanded == owners:
            break
        owners = expanded
    result["addresses"] = sorted({address for owner, kind, address in records if owner in owners and kind == qtype})
    return result


def probe_observation_dns(target, entry, qtype, protocol, timeout_ms):
    started = time.monotonic()
    deadline = started + timeout_ms / 1000
    result = {"resolver": target["id"], "port": target["port"], "name": entry["name"],
              "type": "A" if qtype == 1 else "AAAA", "transport": protocol,
              "ok": False, "addresses": []}
    if protocol == "tcp":
        result["connected"] = False
    query_id, packet = build_dns_query(entry["name"], qtype=qtype)
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM if protocol == "udp" else socket.SOCK_STREAM) as stream:
            stream.settimeout(max(0.001, deadline - time.monotonic()))
            stream.connect(("127.0.0.1", target["port"]))
            if protocol == "tcp":
                result["connected"] = True
            if protocol == "udp":
                stream.send(packet)
                response = stream.recv(8192)
            else:
                stream.sendall(struct.pack("!H", len(packet)) + packet)

                def read_count(size):
                    chunks = bytearray()
                    while len(chunks) < size:
                        remaining = deadline - time.monotonic()
                        if remaining <= 0:
                            raise TimeoutError("Истёк тайм-аут запроса DNS")
                        stream.settimeout(remaining)
                        chunk = stream.recv(size - len(chunks))
                        if not chunk:
                            raise ConnectionError("DNS закрыл соединение до ответа")
                        chunks.extend(chunk)
                    return bytes(chunks)

                size = struct.unpack("!H", read_count(2))[0]
                if size > 8192:
                    raise ValueError("DNS-ответ превышает предел наблюдения 8 КиБ")
                response = read_count(size)
            result.update(parse_observation_dns_response(response, query_id, entry["name"], qtype))
            result["ok"] = result["rcode"] == 0 and not result["truncated"] and bool(result["addresses"])
    except Exception as error:
        result["error"] = dns_lab_error(error)
    result["latencyMs"] = max(1, round((time.monotonic() - started) * 1000))
    return result


def observation_comparison(probe, baseline, expected):
    if "error" in probe or probe.get("truncated"):
        return "incomplete"
    if expected:
        return "expected" if probe["ok"] and set(probe["addresses"]) <= set(expected) else "different"
    if not baseline or not baseline.get("ok"):
        return "no_baseline"
    return "same" if probe["ok"] and probe["addresses"] == baseline["addresses"] else "different"


def collect_observation_route_context(app_dir):
    """Only inspect rules. A router-originated probe cannot validate LAN ingress."""
    tables = {}
    for family, binary_name in (("ipv4", "iptables"), ("ipv6", "ip6tables")):
        result = run_dns_tool(find_dns_tool(app_dir, binary_name), ["-t", "nat", "-S"])
        output = result.get("output", "")
        lines = [line[:500] for line in output.splitlines()
                 if line.startswith("-A PREROUTING ") or "MIHUI_DNS" in line or "_DNS" in line]
        tables[family] = {"available": result["ok"], "rules": lines[:64],
                          "truncated": len(lines) > 64, "revision": config_revision(output)[:12] if result["ok"] else ""}
    router = run_dns_tool(find_dns_tool(app_dir, "ndmc"), ["-c", "show running-config"])
    lines = {line.strip() for line in router.get("output", "").splitlines()}
    disabled = bool(lines & {"dns-proxy no filter engine", "no dns-proxy filter engine"})
    configured = any(line.startswith("dns-proxy filter engine ") for line in lines)
    return {"tables": tables, "filterEngine": "disabled" if router["ok"] and disabled
            else "configured" if router["ok"] and configured else "unknown",
            "lanPathVerified": False}


def collect_local_dns_observation(app_dir, settings, config_text, previous):
    discovered = discover_observation_resolvers()
    runtime = load_dns_protection_runtime(app_dir)
    summary = summarize_dns_config(config_text)
    # Keep the applied built-in candidate even when the firmware no longer lists it.
    applied = DNS_PROTECTION_LOCAL_PORT if has_managed_dns_config(config_text) and f"udp://127.0.0.1:{DNS_PROTECTION_LOCAL_PORT}" in "\n".join(extract_dns_config_block(config_text)) else None
    ports = sorted({item["port"] for item in discovered["candidates"]})
    sampled = ([applied] if applied else []) + [port for port in ports if port != applied]
    sampled = sampled[:3]
    targets = [{"id": "system", "port": 53}]
    mihomo_configured = summary.get("enable") == "true" and summary.get("listen") in {":1053", "0.0.0.0:1053", "127.0.0.1:1053", "[::]:1053"}
    if mihomo_configured:
        targets.append({"id": "mihomo", "port": DNS_PROTECTION_PORT})
    targets.extend({"id": f"firmware:{port}", "port": port} for port in sampled)
    jobs = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        for target in targets:
            for entry in settings["localNames"]:
                for qtype in (1, 28):
                    for protocol in ("udp", "tcp"):
                        jobs.append(pool.submit(probe_observation_dns, target, entry, qtype, protocol, settings["timeoutMs"]))
        probes = [job.result() for job in jobs]
    for probe in probes:
        baseline = next((item for item in probes if item["resolver"] == "system" and
                         all(item[key] == probe[key] for key in ("name", "type", "transport"))), None)
        entry = next(item for item in settings["localNames"] if item["name"] == probe["name"])
        expected = [value for value in entry["expectedAddresses"] if ipaddress.ip_address(value).version == (4 if probe["type"] == "A" else 6)]
        probe["comparison"] = observation_comparison(probe, baseline, expected)
    try:
        boot_id = Path("/proc/sys/kernel/random/boot_id").read_text().strip()[:64]
    except OSError:
        boot_id = ""
    previous = previous or {}
    return {
        "firmware": discovered, "sampledPorts": sampled, "appliedLocalPort": applied,
        "candidatePorts": ports, "candidatesChanged": "candidatePorts" in previous and previous["candidatePorts"] != ports,
        "bootId": boot_id, "rebootDetected": bool(boot_id and previous.get("bootId") and previous["bootId"] != boot_id),
        "requestedMode": runtime["requestedMode"], "mihomoConfigured": mihomo_configured,
        "names": settings["localNames"], "probes": probes,
        "route": collect_observation_route_context(app_dir),
        "notice": "Запросы выполняет роутер, не LAN-клиент. Проверены только A/AAAA. PTR, mDNS и доступность самих сервисов не проверяются.",
    }


def default_dns_lab_settings():
    return {
        "enabled": False,
        "intervalSeconds": 300,
        "timeoutMs": 4000,
        "localObservation": False,
        "localNames": [],
    }


def validate_dns_lab_settings(payload):
    if not isinstance(payload, dict):
        raise TypeError("Настройки наблюдения должны быть объектом")
    interval = payload.get("intervalSeconds")
    timeout = payload.get("timeoutMs")
    if isinstance(interval, bool) or not isinstance(interval, int) or not 60 <= interval <= 3600:
        raise ValueError("Интервал наблюдения должен быть от 60 до 3600 секунд")
    if isinstance(timeout, bool) or not isinstance(timeout, int) or not 1000 <= timeout <= 10000:
        raise ValueError("Тайм-аут должен быть от 1000 до 10000 мс")
    for key in ("enabled", "localObservation"):
        if key in payload and not isinstance(payload[key], bool):
            raise ValueError("Переключатели наблюдения должны быть логическими значениями")
    names = payload.get("localNames", [])
    if not isinstance(names, list) or len(names) > 4:
        raise ValueError("Укажите не более четырёх домашних имён")
    normalized = []
    for item in names:
        if not isinstance(item, dict) or not isinstance(item.get("name"), str):
            raise ValueError("Для каждой проверки необходимо DNS-имя")
        try:
            name = item["name"].strip().rstrip(".").encode("idna").decode("ascii").lower()
        except UnicodeError as error:
            raise ValueError("Некорректное DNS-имя") from error
        if len(name) > 253 or not all(re.fullmatch(r"[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?", label) for label in name.split(".")):
            raise ValueError("Введите DNS-имя без схемы, порта и пути")
        expected = item.get("expectedAddresses", [])
        if not isinstance(expected, list) or len(expected) > 8:
            raise ValueError("Для имени допустимо не более восьми ожидаемых IP-адресов")
        try:
            addresses = sorted({str(ipaddress.ip_address(value)) for value in expected if isinstance(value, str)})
        except ValueError as error:
            raise ValueError("Некорректный ожидаемый IP-адрес") from error
        if any(not isinstance(value, str) for value in expected):
            raise ValueError("Ожидаемые IP-адреса должны быть строками")
        if name in {entry["name"] for entry in normalized}:
            raise ValueError("DNS-имена в списке не должны повторяться")
        normalized.append({"name": name, "expectedAddresses": addresses})
    return {
        "enabled": bool(payload.get("enabled", False)),
        "intervalSeconds": interval,
        "timeoutMs": timeout,
        "localObservation": payload.get("localObservation", False),
        "localNames": normalized,
    }


def dns_lab_settings_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_DNS_LAB_SETTINGS_PATH", str(Path(app_dir) / "dns-lab.json")))


def dns_lab_runtime_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_DNS_LAB_RUNTIME_PATH", str(Path(app_dir) / "dns-lab-runtime.json")))


def dns_lab_log_path(app_dir):
    env = get_env(app_dir)
    return Path(env.get("MIHUI_DNS_LAB_LOG_PATH", str(Path(app_dir) / "dns-lab.jsonl")))


def load_dns_lab_settings(app_dir):
    defaults = default_dns_lab_settings()
    saved = read_json_file(dns_lab_settings_path(app_dir), {})
    merged = {key: saved.get(key, value) for key, value in defaults.items()}
    try:
        return validate_dns_lab_settings(merged)
    except (TypeError, ValueError):
        return defaults


def save_dns_lab_settings(app_dir, settings):
    write_json_atomic(dns_lab_settings_path(app_dir), settings)


def default_dns_lab_runtime():
    return {
        "state": "idle",
        "rawState": "idle",
        "message": "Проверка ещё не выполнялась",
        "checkedAt": None,
        "durationMs": None,
        "consecutiveRawState": 0,
        "consecutiveHealthy": 0,
        "consecutiveUnstable": 0,
        "consecutiveDnsIssue": 0,
        "whitelistContext": {},
        "observation": None,
    }


def load_dns_lab_runtime(app_dir):
    defaults = default_dns_lab_runtime()
    saved = read_json_file(dns_lab_runtime_path(app_dir), {})
    return {key: saved.get(key, value) for key, value in defaults.items()}


def save_dns_lab_runtime(app_dir, runtime):
    write_json_atomic(dns_lab_runtime_path(app_dir), runtime)


def read_dns_lab_events(app_dir, limit=DNS_LAB_STATUS_EVENT_LIMIT):
    try:
        lines = dns_lab_log_path(app_dir).read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    events = []
    for line in lines[-max(1, int(limit)):]:
        try:
            event = json.loads(line)
        except (TypeError, ValueError):
            continue
        if isinstance(event, dict):
            events.append(event)
    return events


def append_dns_lab_event(app_dir, event):
    path = dns_lab_log_path(app_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
        if len(lines) > DNS_LAB_EVENT_LIMIT or path.stat().st_size > DNS_LAB_LOG_MAX_BYTES:
            retained = []
            retained_bytes = 0
            for line in reversed(lines[-DNS_LAB_EVENT_LIMIT:]):
                line_bytes = len(line.encode("utf-8")) + 1
                if retained and retained_bytes + line_bytes > DNS_LAB_LOG_MAX_BYTES:
                    break
                retained.append(line)
                retained_bytes += line_bytes
            path.write_text(
                "\n".join(reversed(retained)) + "\n",
                encoding="utf-8",
            )
    except OSError:
        pass


def snapshot_dns_lab_job():
    with dns_lab_state_lock:
        return dict(dns_lab_job_state)


def get_dns_lab_whitelist_context(app_dir):
    settings = load_whitelist_monitor_settings(app_dir)
    runtime = load_whitelist_monitor_runtime(app_dir, settings)
    fallback_active = has_whitelist_fallback_config(read_config_text(get_config_path(app_dir)))
    if fallback_active:
        context_state = "active"
    elif runtime.get("state") in {"suspected", "confirmed"}:
        context_state = str(runtime.get("state"))
    elif settings.get("enabled"):
        context_state = "normal"
    else:
        context_state = "disabled"
    return {
        "state": context_state,
        "monitorEnabled": bool(settings.get("enabled")),
        "monitorState": str(runtime.get("state") or "idle"),
        "evidenceState": str(runtime.get("evidenceState") or "none"),
        "accessMode": str(runtime.get("accessMode") or "unknown"),
        "fallbackActive": bool(fallback_active),
        "automaticActionPending": str(runtime.get("automaticActionPending") or ""),
        "lastConfigAction": str(runtime.get("lastConfigAction") or ""),
        "lastConfigActionAt": runtime.get("lastConfigActionAt"),
        "lastConfigActionOk": runtime.get("lastConfigActionOk"),
    }


def extract_dns_config_block(text):
    lines = str(text or "").splitlines()
    for index, line in enumerate(lines):
        match = re.match(r"^(\s*)dns\s*:\s*(?:#.*)?$", line)
        if not match:
            continue
        indent = len(match.group(1))
        block = []
        for candidate in lines[index + 1:]:
            if candidate.strip():
                candidate_indent = len(candidate) - len(candidate.lstrip(" "))
                if candidate_indent <= indent:
                    break
            block.append(candidate)
        return block
    return []


def dns_config_scalar(block, key):
    pattern = re.compile(rf"^\s+{re.escape(key)}\s*:\s*([^#]+?)\s*$")
    for line in block:
        match = pattern.match(line)
        if match:
            return match.group(1).strip().strip("'\"")
    return ""


def dns_config_list_values(block, key):
    values = []
    key_pattern = re.compile(rf"^(\s+){re.escape(key)}\s*:\s*(.*?)\s*$")
    for index, line in enumerate(block):
        match = key_pattern.match(line.split("#", 1)[0])
        if not match:
            continue
        indent = len(match.group(1))
        inline = match.group(2).strip()
        if inline.startswith("[") and inline.endswith("]"):
            values.extend(item.strip().strip("'\"") for item in inline[1:-1].split(",") if item.strip())
        for candidate in block[index + 1:]:
            clean = candidate.split("#", 1)[0].rstrip()
            if not clean.strip():
                continue
            candidate_indent = len(clean) - len(clean.lstrip(" "))
            if candidate_indent <= indent:
                break
            item = re.match(r"^\s*-\s*(.+?)\s*$", clean)
            if item:
                values.append(item.group(1).strip().strip("'\""))
        break
    return values


def summarize_dns_config(text):
    block = extract_dns_config_block(text)
    if not block:
        return {
            "hasDns": False,
            "revision": config_revision(text)[:12],
            "upstreams": {},
        }
    upstreams = {}
    transports = {}
    for key in ("default-nameserver", "nameserver", "fallback", "proxy-server-nameserver"):
        values = dns_config_list_values(block, key)
        upstreams[key] = len(values)
        for value in values:
            scheme = urllib.parse.urlsplit(value).scheme.casefold() if "://" in value else "udp"
            transports[scheme or "udp"] = transports.get(scheme or "udp", 0) + 1
    return {
        "hasDns": True,
        "revision": config_revision(text)[:12],
        "enable": dns_config_scalar(block, "enable"),
        "listen": dns_config_scalar(block, "listen"),
        "enhancedMode": dns_config_scalar(block, "enhanced-mode"),
        "preferH3": dns_config_scalar(block, "prefer-h3"),
        "fallbackLazyQuery": dns_config_scalar(block, "fallback-lazy-query"),
        "upstreams": upstreams,
        "transports": transports,
    }


def dns_lab_system_resolver():
    try:
        lines = Path("/etc/resolv.conf").read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        lines = []
    for line in lines:
        match = re.match(r"^\s*nameserver\s+([^\s#]+)", line)
        if not match:
            continue
        try:
            return str(ipaddress.ip_address(match.group(1)))
        except ValueError:
            continue
    return "127.0.0.1"


def dns_lab_decode_proc_address(value):
    address_hex = value.split(":", 1)[0]
    try:
        if len(address_hex) == 8:
            return socket.inet_ntop(socket.AF_INET, bytes.fromhex(address_hex)[::-1])
        if address_hex == "0" * 32:
            return "::"
    except (OSError, ValueError):
        pass
    return "ipv6" if len(address_hex) == 32 else "unknown"


def get_port_listeners(port):
    listeners = []
    inodes = set()
    target_port = f"{int(port):04X}"
    sources = (("udp", "/proc/net/udp"), ("udp6", "/proc/net/udp6"), ("tcp", "/proc/net/tcp"), ("tcp6", "/proc/net/tcp6"))
    for protocol, source in sources:
        try:
            lines = Path(source).read_text(encoding="utf-8", errors="replace").splitlines()[1:]
        except OSError:
            continue
        for line in lines:
            fields = line.split()
            if len(fields) < 10 or ":" not in fields[1]:
                continue
            local_port = fields[1].rsplit(":", 1)[1]
            if local_port.upper() != target_port or (protocol.startswith("tcp") and fields[3] != "0A"):
                continue
            inode = fields[9]
            inodes.add(inode)
            listeners.append({
                "protocol": protocol,
                "address": dns_lab_decode_proc_address(fields[1]),
                "owners": [],
                "inode": inode,
            })
    owners = {inode: set() for inode in inodes}
    if inodes:
        for proc_dir in Path("/proc").glob("[0-9]*"):
            try:
                name = (proc_dir / "comm").read_text(encoding="utf-8", errors="replace").strip()
                for fd in (proc_dir / "fd").iterdir():
                    target = os.readlink(fd)
                    match = re.fullmatch(r"socket:\[(\d+)\]", target)
                    if match and match.group(1) in owners:
                        owners[match.group(1)].add(name or proc_dir.name)
            except OSError:
                continue
    for item in listeners:
        item["owners"] = sorted(owners.get(item.pop("inode"), set()))
    return {
        "available": any(Path(source).is_file() for _, source in sources),
        "listeners": listeners,
    }


def get_dns_port_listeners():
    return get_port_listeners(53)


def get_dns_lab_system_health(app_dir):
    health = {"hostname": socket.gethostname()}
    try:
        health["loadAverage"] = [round(value, 2) for value in os.getloadavg()]
    except (AttributeError, OSError):
        health["loadAverage"] = []
    try:
        health["uptimeSeconds"] = int(float(Path("/proc/uptime").read_text().split()[0]))
    except (OSError, ValueError, IndexError):
        health["uptimeSeconds"] = None
    try:
        memory = {}
        for line in Path("/proc/meminfo").read_text().splitlines():
            key, value = line.split(":", 1)
            if key in {"MemTotal", "MemAvailable"}:
                memory[key] = int(value.strip().split()[0]) * 1024
        health["memory"] = {
            "total": memory.get("MemTotal"),
            "available": memory.get("MemAvailable"),
        }
    except (OSError, ValueError, IndexError):
        health["memory"] = {}
    try:
        disk = shutil.disk_usage(str(app_dir))
        health["disk"] = {"total": disk.total, "free": disk.free}
    except OSError:
        health["disk"] = {}
    return health


def get_dns_lab_services(app_dir):
    nodes = get_current_nodes(app_dir)
    node_items = nodes.get("nodes", []) if nodes.get("ok") else []
    group_items = nodes.get("groups", []) if nodes.get("ok") else []
    key_groups = []
    for name in ("PROXY", "FALLBACK", "FASTEST"):
        group = next((item for item in group_items if item.get("name") == name), None)
        if group:
            key_groups.append({
                "name": name,
                "type": str(group.get("type") or ""),
                "candidateCount": len(group.get("all") or []),
                "hasSelection": bool(group.get("now")),
                "selectedAlive": group.get("selected", {}).get("alive"),
            })
    return {
        "mihomo": get_mihomo_service_status(app_dir),
        "xkeen": {key: value for key, value in get_xkeen_service_status(app_dir).items() if key != "detail"},
        "nodes": {
            "available": bool(nodes.get("ok")),
            "total": len(node_items),
            "alive": sum(item.get("alive") is True for item in node_items),
            "dead": sum(item.get("alive") is False for item in node_items),
            "unknown": sum(item.get("alive") is None for item in node_items),
            "providerCount": len(nodes.get("providers", [])) if nodes.get("ok") else 0,
        },
        "groups": key_groups,
    }


def build_dns_query(name=DNS_LAB_QUERY_NAME, qtype=1):
    query_id = uuid.uuid4().int & 0xFFFF
    labels = str(name).strip(".").split(".")
    qname = b"".join(bytes([len(label.encode("idna"))]) + label.encode("idna") for label in labels) + b"\x00"
    return query_id, struct.pack("!HHHHHH", query_id, 0x0100, 1, 0, 0, 0) + qname + struct.pack("!HH", qtype, 1)


def parse_dns_response(payload, query_id):
    if len(payload) < 12:
        raise ValueError("short DNS response")
    response_id, flags, questions, answers, _, _ = struct.unpack("!HHHHHH", payload[:12])
    if response_id != query_id:
        raise ValueError("DNS response id mismatch")
    if not flags & 0x8000:
        raise ValueError("not a DNS response")
    return {
        "rcode": flags & 0x000F,
        "answerCount": answers,
        "questionCount": questions,
        "truncated": bool(flags & 0x0200),
    }


def receive_exact(stream, size):
    chunks = []
    remaining = size
    while remaining:
        chunk = stream.recv(remaining)
        if not chunk:
            raise ConnectionError("connection closed")
        chunks.append(chunk)
        remaining -= len(chunk)
    return b"".join(chunks)


def dns_lab_error(error):
    if isinstance(error, (socket.timeout, TimeoutError)):
        category = "timeout"
    elif isinstance(error, ssl.SSLCertVerificationError):
        category = "certificate"
    elif isinstance(error, ssl.SSLError):
        category = "tls"
    elif isinstance(error, ConnectionRefusedError):
        category = "refused"
    elif isinstance(error, OSError) and getattr(error, "errno", None) in {101, 113}:
        category = "no_route"
    elif isinstance(error, ConnectionResetError):
        category = "reset"
    else:
        category = "network"
    return {"category": category, "detail": str(error)[:240]}


def probe_dns_lab_plain(target, protocol, timeout_ms):
    started = time.monotonic()
    result = {
        "id": target["id"],
        "label": target["label"],
        "address": target["address"],
        "transport": protocol,
        "ok": False,
        "latencyMs": None,
    }
    if protocol == "tcp":
        result["connected"] = False
    query_id, packet = build_dns_query()
    family = socket.AF_INET6 if ":" in target["address"] else socket.AF_INET
    try:
        if protocol == "udp":
            with socket.socket(family, socket.SOCK_DGRAM) as stream:
                stream.settimeout(timeout_ms / 1000)
                stream.sendto(packet, (target["address"], 53))
                payload, _ = stream.recvfrom(4096)
        else:
            with socket.create_connection((target["address"], 53), timeout=timeout_ms / 1000) as stream:
                result["connected"] = True
                stream.settimeout(timeout_ms / 1000)
                stream.sendall(struct.pack("!H", len(packet)) + packet)
                payload_size = struct.unpack("!H", receive_exact(stream, 2))[0]
                payload = receive_exact(stream, payload_size)
        parsed = parse_dns_response(payload, query_id)
        result.update(parsed)
        result["ok"] = parsed["rcode"] == 0
    except Exception as error:
        result["error"] = dns_lab_error(error)
        if protocol == "tcp":
            result["failureStage"] = "response" if result["connected"] else "connect"
    result["latencyMs"] = max(1, round((time.monotonic() - started) * 1000))
    return result


def probe_dns_lab_dot(target, timeout_ms):
    started = time.monotonic()
    result = {
        "id": target["id"],
        "label": target["label"],
        "address": target["address"],
        "transport": "dot",
        "ok": False,
        "latencyMs": None,
    }
    query_id, packet = build_dns_query()
    try:
        context = ssl.create_default_context()
        with socket.create_connection((target["address"], 853), timeout=timeout_ms / 1000) as raw:
            raw.settimeout(timeout_ms / 1000)
            with context.wrap_socket(raw, server_hostname=target["hostname"]) as stream:
                stream.sendall(struct.pack("!H", len(packet)) + packet)
                payload_size = struct.unpack("!H", receive_exact(stream, 2))[0]
                payload = receive_exact(stream, payload_size)
                parsed = parse_dns_response(payload, query_id)
                result.update(parsed)
                result.update({
                    "ok": parsed["rcode"] == 0,
                    "tlsVersion": stream.version() or "",
                    "cipher": (stream.cipher() or ("",))[0],
                })
    except Exception as error:
        result["error"] = dns_lab_error(error)
    result["latencyMs"] = max(1, round((time.monotonic() - started) * 1000))
    return result


def decode_http_chunked_body(body):
    decoded = bytearray()
    position = 0
    while True:
        line_end = body.find(b"\r\n", position)
        if line_end < 0:
            raise ValueError("invalid chunked response")
        try:
            size = int(body[position:line_end].split(b";", 1)[0], 16)
        except ValueError as error:
            raise ValueError("invalid chunk size") from error
        position = line_end + 2
        if size == 0:
            return bytes(decoded)
        chunk_end = position + size
        if chunk_end + 2 > len(body) or body[chunk_end:chunk_end + 2] != b"\r\n":
            raise ValueError("incomplete chunked response")
        decoded.extend(body[position:chunk_end])
        position = chunk_end + 2


def probe_dns_lab_doh(target, timeout_ms):
    started = time.monotonic()
    result = {
        "id": target["id"],
        "label": target["label"],
        "address": target["address"],
        "transport": "doh",
        "ok": False,
        "latencyMs": None,
    }
    try:
        context = ssl.create_default_context()
        with socket.create_connection((target["address"], 443), timeout=timeout_ms / 1000) as raw:
            raw.settimeout(timeout_ms / 1000)
            with context.wrap_socket(raw, server_hostname=target["hostname"]) as stream:
                request = (
                    f"GET {target['dohPath']} HTTP/1.1\r\n"
                    f"Host: {target['hostname']}\r\n"
                    "Accept: application/dns-json\r\n"
                    "Connection: close\r\n\r\n"
                ).encode("ascii")
                stream.sendall(request)
                response = b""
                while len(response) < 65536:
                    chunk = stream.recv(4096)
                    if not chunk:
                        break
                    response += chunk
                header_bytes, separator, body = response.partition(b"\r\n\r\n")
                if not separator:
                    raise ValueError("incomplete DoH HTTP response")
                header_text = header_bytes.decode("iso-8859-1", "replace")
                status_line = header_text.split("\r\n", 1)[0]
                headers = {}
                for line in header_text.split("\r\n")[1:]:
                    if ":" in line:
                        key, value = line.split(":", 1)
                        headers[key.strip().casefold()] = value.strip()
                match = re.match(r"^HTTP/\d(?:\.\d)?\s+(\d{3})", status_line)
                if not match:
                    raise ValueError("invalid DoH HTTP response")
                status = int(match.group(1))
                if "chunked" in headers.get("transfer-encoding", "").casefold():
                    body = decode_http_chunked_body(body)
                try:
                    payload = json.loads(body.decode("utf-8", "replace"))
                except (TypeError, ValueError) as error:
                    raise ValueError("invalid DoH JSON response") from error
                dns_status = payload.get("Status") if isinstance(payload, dict) else None
                answers = payload.get("Answer") if isinstance(payload, dict) else None
                result.update({
                    "ok": status == 200 and dns_status == 0,
                    "httpStatus": status,
                    "dnsStatus": dns_status,
                    "answerCount": len(answers) if isinstance(answers, list) else 0,
                    "tlsVersion": stream.version() or "",
                    "cipher": (stream.cipher() or ("",))[0],
                })
    except Exception as error:
        result["error"] = dns_lab_error(error)
    result["latencyMs"] = max(1, round((time.monotonic() - started) * 1000))
    return result


def run_dns_lab_network_probes(timeout_ms):
    system_target = {
        "id": "system",
        "label": "Системный DNS",
        "address": dns_lab_system_resolver(),
    }
    plain_targets = [system_target, *DNS_LAB_PLAIN_TARGETS]
    jobs = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        for target in plain_targets:
            for protocol in ("udp", "tcp"):
                jobs.append(("plain", pool.submit(probe_dns_lab_plain, target, protocol, timeout_ms)))
        for target in DNS_LAB_ENCRYPTED_TARGETS:
            jobs.append(("encrypted", pool.submit(probe_dns_lab_dot, target, timeout_ms)))
            jobs.append(("encrypted", pool.submit(probe_dns_lab_doh, target, timeout_ms)))
        plain = []
        encrypted = []
        for kind, future in jobs:
            result = future.result()
            (plain if kind == "plain" else encrypted).append(result)
    return {"plain": plain, "encrypted": encrypted}


def classify_dns_lab_cycle(probes, previous_runtime):
    plain = probes.get("plain", [])
    encrypted = probes.get("encrypted", [])
    system = [item for item in plain if item.get("id") == "system"]
    public_plain = [item for item in plain if item.get("id") != "system"]
    dot = [item for item in encrypted if item.get("transport") == "dot"]
    doh = [item for item in encrypted if item.get("transport") == "doh"]
    system_ok = sum(item.get("ok") is True for item in system)
    public_plain_ok = sum(item.get("ok") is True for item in public_plain)
    dot_ok = sum(item.get("ok") is True for item in dot)
    doh_ok = sum(item.get("ok") is True for item in doh)
    public_ok = public_plain_ok + dot_ok + doh_ok
    system_udp = next((item for item in system if item.get("transport") == "udp"), None)
    system_tcp = next((item for item in system if item.get("transport") == "tcp"), None)

    if public_ok <= 1:
        raw_state = "link_unstable"
        raw_message = "Одновременно недоступны разные DNS-транспорты: вероятнее нестабильность канала"
    elif system_ok == 0 and doh_ok >= 1:
        raw_state = "dns_issue"
        raw_message = "Системный DNS не отвечает, хотя DNS-over-HTTPS доступен"
    elif (
        system_udp
        and system_udp.get("ok") is True
        and system_tcp
        and system_tcp.get("ok") is not True
        and system_tcp.get("connected") is True
        and public_plain_ok >= 4
        and (dot_ok >= 1 or doh_ok >= 1)
    ):
        raw_state = "upstream_limited"
        raw_message = (
            "Системный DNS принимает TCP-соединение, но внешний запрос остаётся без ответа; "
            "вероятно, upstream не обслуживает TCP"
        )
    elif system_ok == 2 and public_plain_ok >= 4 and (dot_ok == 0 or doh_ok == 0):
        raw_state = "selective"
        if dot_ok == 0 and doh_ok >= 1:
            raw_message = "Обычный DNS и DoH работают, а DNS-over-TLS недоступен"
        elif doh_ok == 0 and dot_ok >= 1:
            raw_message = "Обычный DNS и DoT работают, а DNS-over-HTTPS недоступен"
        else:
            raw_message = "Обычный DNS работает, а зашифрованные DNS-транспорты недоступны"
    elif system_ok == 2 and public_plain_ok >= 4:
        raw_state = "healthy"
        raw_message = "Системный и публичный DNS отвечают"
    else:
        raw_state = "degraded"
        raw_message = "Часть DNS-проверок завершилась сбоем"

    previous_raw = str(previous_runtime.get("rawState") or "idle")
    consecutive = int(previous_runtime.get("consecutiveRawState") or 0) + 1 if previous_raw == raw_state else 1
    if raw_state in {"link_unstable", "dns_issue", "upstream_limited", "selective", "degraded"} and consecutive < 2:
        state = "observing"
        message = f"Единичное наблюдение: {raw_message.lower()}. Нужен повторный цикл"
    else:
        state = raw_state
        message = raw_message
    return {
        "state": state,
        "rawState": raw_state,
        "message": message,
        "consecutiveRawState": consecutive,
        "consecutiveHealthy": int(previous_runtime.get("consecutiveHealthy") or 0) + 1 if raw_state == "healthy" else 0,
        "consecutiveUnstable": int(previous_runtime.get("consecutiveUnstable") or 0) + 1 if raw_state == "link_unstable" else 0,
        "consecutiveDnsIssue": int(previous_runtime.get("consecutiveDnsIssue") or 0) + 1 if raw_state in {"dns_issue", "upstream_limited", "selective"} else 0,
        "counts": {
            "systemOk": system_ok,
            "systemTotal": len(system),
            "publicPlainOk": public_plain_ok,
            "publicPlainTotal": len(public_plain),
            "dotOk": dot_ok,
            "dotTotal": len(dot),
            "dohOk": doh_ok,
            "dohTotal": len(doh),
        },
    }


def run_dns_lab_cycle(app_dir):
    with dns_lab_lock:
        started = time.monotonic()
        checked_at = int(time.time())
        settings = load_dns_lab_settings(app_dir)
        previous_runtime = load_dns_lab_runtime(app_dir)
        whitelist_context = get_dns_lab_whitelist_context(app_dir)
        probes = run_dns_lab_network_probes(settings["timeoutMs"])
        classification = classify_dns_lab_cycle(probes, previous_runtime)
        config_text = read_config_text(get_config_path(app_dir))
        event = {
            "at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "timestamp": checked_at,
            "type": "measurement",
            "state": classification["state"],
            "rawState": classification["rawState"],
            "message": classification["message"],
            "consecutiveRawState": classification["consecutiveRawState"],
            "counts": classification["counts"],
            "routeContext": "system",
            "routeWarning": "Системный маршрут роутера может перехватываться XKeen; результат не доказывает DIRECT",
            "queryName": DNS_LAB_QUERY_NAME,
            "probes": probes,
            "whitelist": {
                **whitelist_context,
                "changed": whitelist_context.get("state") != previous_runtime.get("whitelistContext", {}).get("state"),
                "previousState": previous_runtime.get("whitelistContext", {}).get("state"),
            },
            "config": summarize_dns_config(config_text),
            "port53": get_dns_port_listeners(),
            "services": get_dns_lab_services(app_dir),
            "system": get_dns_lab_system_health(app_dir),
        }
        event["durationMs"] = max(1, round((time.monotonic() - started) * 1000))
        if settings["localObservation"]:
            event["observation"] = collect_local_dns_observation(app_dir, settings, config_text, previous_runtime.get("observation"))
            event["finishedTimestamp"] = int(time.time())
            event["whitelistEnd"] = get_dns_lab_whitelist_context(app_dir)
            event["contextChangedDuringMeasurement"] = (
                any(event["whitelistEnd"].get(key) != whitelist_context.get(key)
                    for key in ("state", "fallbackActive", "accessMode"))
                or config_revision(read_config_text(get_config_path(app_dir))) != config_revision(config_text)
            )
            event["durationMs"] = max(1, round((time.monotonic() - started) * 1000))
        runtime = {
            "state": classification["state"],
            "rawState": classification["rawState"],
            "message": classification["message"],
            "checkedAt": checked_at,
            "durationMs": event["durationMs"],
            "consecutiveRawState": classification["consecutiveRawState"],
            "consecutiveHealthy": classification["consecutiveHealthy"],
            "consecutiveUnstable": classification["consecutiveUnstable"],
            "consecutiveDnsIssue": classification["consecutiveDnsIssue"],
            "whitelistContext": whitelist_context,
            "observation": {key: event["observation"][key] for key in ("candidatePorts", "bootId")}
            if "observation" in event else None,
        }
        append_dns_lab_event(app_dir, event)
        save_dns_lab_runtime(app_dir, runtime)
        return event


def run_dns_lab_job(app_dir):
    error_message = ""
    try:
        run_dns_lab_cycle(app_dir)
    except Exception as error:
        error_message = str(error)[:500]
        checked_at = int(time.time())
        runtime = load_dns_lab_runtime(app_dir)
        runtime.update({
            "state": "error",
            "rawState": "error",
            "message": error_message,
            "checkedAt": checked_at,
        })
        save_dns_lab_runtime(app_dir, runtime)
        append_dns_lab_event(app_dir, {
            "at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "timestamp": checked_at,
            "type": "internal_error",
            "state": "error",
            "rawState": "error",
            "message": error_message,
            "routeContext": "system",
            "whitelist": get_dns_lab_whitelist_context(app_dir),
        })
    finally:
        with dns_lab_state_lock:
            dns_lab_job_state.update({
                "running": False,
                "finishedAt": int(time.time()),
                "error": error_message,
            })


def start_dns_lab_check(app_dir):
    with dns_lab_state_lock:
        if dns_lab_job_state["running"]:
            return {"ok": False, "message": "Замер DNS уже выполняется", "job": dict(dns_lab_job_state)}
        dns_lab_job_state.update({
            "running": True,
            "startedAt": int(time.time()),
            "finishedAt": None,
            "error": "",
        })
    thread = threading.Thread(target=run_dns_lab_job, args=(Path(app_dir),), daemon=True)
    thread.start()
    return {"ok": True, "job": snapshot_dns_lab_job()}


def get_dns_lab_status(app_dir, event_limit=DNS_LAB_STATUS_EVENT_LIMIT):
    events = read_dns_lab_events(app_dir, limit=event_limit)
    return {
        "ok": True,
        "config": load_dns_lab_settings(app_dir),
        "runtime": load_dns_lab_runtime(app_dir),
        "events": events,
        "latest": events[-1] if events else None,
        "job": snapshot_dns_lab_job(),
    }


def dns_lab_worker(app_dir):
    while True:
        time.sleep(5)
        settings = load_dns_lab_settings(app_dir)
        if not settings["enabled"] or not settings["localObservation"] or snapshot_dns_lab_job()["running"]:
            continue
        runtime = load_dns_lab_runtime(app_dir)
        checked_at = runtime.get("checkedAt")
        now = int(time.time())
        if not isinstance(checked_at, (int, float)) or checked_at > now or now - int(checked_at) >= settings["intervalSeconds"]:
            start_dns_lab_check(app_dir)


def initialize_dns_lab(app_dir):
    thread = threading.Thread(target=dns_lab_worker, args=(Path(app_dir),), daemon=True)
    thread.start()


def normalize_current_group_selections(proxies):
    if not isinstance(proxies, dict):
        return []

    groups = []
    for proxy_name, item in proxies.items():
        if not isinstance(item, dict):
            continue
        options = item.get("all")
        if not isinstance(options, list) and "now" not in item:
            continue

        now = str(item.get("now") or "")
        selected = proxies.get(now)
        groups.append(
            {
                "name": str(item.get("name") or proxy_name or ""),
                "type": str(item.get("type") or ""),
                "now": now,
                "all": [str(option) for option in options] if isinstance(options, list) else [],
                "selected": normalize_selected_group_proxy(selected),
                **({"fixed": item["fixed"]} if str(item.get("type") or "").casefold() == "smart"
                   and isinstance(item.get("fixed"), str) else {}),
            }
        )

    return groups


def normalize_selected_group_proxy(proxy):
    if not isinstance(proxy, dict):
        return {}

    return {
        "name": str(proxy.get("name") or ""),
        "type": str(proxy.get("type") or ""),
        "alive": proxy.get("alive") if isinstance(proxy.get("alive"), bool) else None,
        "udp": proxy.get("udp") if isinstance(proxy.get("udp"), bool) else None,
        "delay": get_proxy_delay(proxy),
    }


provider_names_cache_lock = threading.Lock()
provider_names_cache = {}


def get_config_proxy_provider_names(app_dir):
    config_path = get_config_path(app_dir)
    if not config_path.is_file():
        return set()
    with provider_names_cache_lock:
        before = config_path.stat()
        identity = (str(config_path), before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns)
        if provider_names_cache.get("identity") == identity:
            return set(provider_names_cache["names"])
        text = config_path.read_text(encoding="utf-8", errors="replace")
        names = {normalize_provider_name(name) for name in parse_proxy_provider_names(text)}
        after = config_path.stat()
        if (after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns) == identity[1:]:
            provider_names_cache.clear()
            provider_names_cache.update(identity=identity, names=frozenset(names))
        return names


def parse_proxy_provider_names(text):
    lines = text.splitlines()
    section_indent = None
    child_indent = None
    names = []

    for index, line in enumerate(lines):
        cleaned = strip_yaml_comment(line)
        match = re.match(r"^(\s*)proxy-providers\s*:", cleaned)
        if match:
            section_indent = len(match.group(1))
            start_index = index + 1
            break
    else:
        return names

    for line in lines[start_index:]:
        cleaned = strip_yaml_comment(line)
        if not cleaned.strip():
            continue

        indent = len(cleaned) - len(cleaned.lstrip(" "))
        if indent <= section_indent:
            break
        if child_indent is None:
            child_indent = indent
        if indent != child_indent:
            continue

        match = re.match(r"^\s*([^:\s][^:]*):\s*$", cleaned)
        if match:
            names.append(clean_yaml_key(match.group(1)))

    return [name for name in names if name]


def strip_yaml_comment(line):
    return line.split("#", 1)[0].rstrip()


def clean_yaml_key(value):
    return str(value or "").strip().strip('"').strip("'")


def normalize_provider_name(value):
    return str(value or "").strip().casefold()


def is_config_proxy_provider(configured_names, provider_name, item):
    candidates = [provider_name, item.get("name")]
    return any(normalize_provider_name(candidate) in configured_names for candidate in candidates)


def normalize_current_node(provider_name, proxy):
    if not isinstance(proxy, dict):
        proxy = {"name": str(proxy)}

    return {
        "name": str(proxy.get("name") or ""),
        "provider": str(provider_name or ""),
        "type": str(proxy.get("type") or ""),
        "alive": proxy.get("alive") if isinstance(proxy.get("alive"), bool) else None,
        "udp": proxy.get("udp") if isinstance(proxy.get("udp"), bool) else None,
        "delay": get_proxy_delay(proxy),
    }


def get_proxy_delay(proxy):
    delay = proxy.get("delay")
    if isinstance(delay, (int, float)) and delay > 0:
        return int(delay)

    history = proxy.get("history")
    if isinstance(history, list):
        for item in reversed(history):
            if not isinstance(item, dict):
                continue
            delay = item.get("delay")
            if isinstance(delay, (int, float)) and delay > 0:
                return int(delay)
    return None


def normalize_provider_status(name, item):
    if not isinstance(item, dict):
        item = {}
    proxies = item.get("proxies")
    subscription_info = item.get("subscriptionInfo")
    if not isinstance(subscription_info, dict):
        subscription_info = {}

    return {
        "name": item.get("name") or name,
        "type": item.get("type") or item.get("vehicleType") or "",
        "vehicleType": item.get("vehicleType") or "",
        "updatedAt": item.get("updatedAt") or item.get("updateAt") or "",
        "proxyCount": len(proxies) if isinstance(proxies, list) else None,
        "subscriptionInfo": subscription_info,
    }


def reload_mihomo(app_dir, config_path):
    target_path = str(config_path)
    try:
        current = mihomo_api_request(app_dir, "/configs", timeout=5)
    except Exception as error:
        return {
            "ok": False,
            "method": "mihomo-api",
            "stage": "prepare",
            "uncertain": False,
            "message": str(error),
        }

    current_path = str(current.get("path") or "") if isinstance(current, dict) else ""
    if current_path and not same_config_path(current_path, target_path):
        return {
            "ok": False,
            "method": "mihomo-api",
            "stage": "prepare",
            "uncertain": False,
            "path": current_path,
            "message": f"Mihomo использует другой путь конфигурации: {current_path}",
        }

    previous_select_groups = set()
    if has_config_smart_groups(read_config_text(config_path)):
        try:
            previous = load_proxy_groups(app_dir)
            previous_select_groups = {
                name for name, proxy in previous.items()
                if isinstance(proxy, dict) and str(proxy.get("type") or "").casefold() in {"select", "selector"}
            }
        except Exception as error:
            return {"ok": False, "method": "mihomo-api", "stage": "prepare", "uncertain": False,
                    "message": f"Не удалось проверить группы перед применением: {error}"}

    try:
        mihomo_api_request(
            app_dir,
            "/configs?force=true",
            method="PUT",
            payload={"path": target_path},
            timeout=10,
        )
    except urllib.error.HTTPError as error:
        return {
            "ok": False,
            "method": "mihomo-api",
            "stage": "apply",
            "uncertain": False,
            "message": str(error),
        }
    except Exception as error:
        return {
            "ok": False,
            "method": "mihomo-api",
            "stage": "apply",
            "uncertain": True,
            "message": str(error),
        }

    try:
        version = mihomo_api_request(app_dir, "/version", timeout=5)
        confirmed = mihomo_api_request(app_dir, "/configs", timeout=5)
    except Exception as error:
        return {
            "ok": False,
            "method": "mihomo-api",
            "stage": "verify",
            "uncertain": True,
            "message": str(error),
        }

    confirmed_path = str(confirmed.get("path") or "") if isinstance(confirmed, dict) else ""
    if confirmed_path and not same_config_path(confirmed_path, target_path):
        return {
            "ok": False,
            "method": "mihomo-api",
            "stage": "verify",
            "uncertain": True,
            "path": confirmed_path,
            "message": "Mihomo не подтвердил путь применённой конфигурации",
        }

    result = {
        "ok": True,
        "verified": True,
        "method": "mihomo-api",
        "path": confirmed_path or target_path,
        "pathConfirmed": bool(confirmed_path),
        "version": str(version.get("version") or "") if isinstance(version, dict) else "",
    }
    if previous_select_groups:
        cleared = []
        errors = []
        try:
            proxies = load_proxy_groups(app_dir)
            for group in sorted(previous_select_groups):
                proxy = proxies.get(group)
                if not isinstance(proxy, dict) or str(proxy.get("type") or "").casefold() != "smart":
                    continue
                reset = reset_smart_proxy_group(app_dir, group)
                if reset["ok"]:
                    cleared.append(group)
                else:
                    errors.append(f"{group}: {reset['message']}")
        except Exception as error:
            errors.append(str(error))
        result["smartReset"] = {"ok": not errors, "groups": cleared}
        if errors:
            result["smartReset"]["message"] = "Не удалось включить автовыбор Smart. В разделе «Ноды» нажмите «Включить автовыбор». " + "; ".join(errors)
    return result


def same_config_path(left, right):
    return os.path.normcase(os.path.normpath(str(left))) == os.path.normcase(os.path.normpath(str(right)))


def detect_router_uis(app_dir, host):
    host_name = host.split(":", 1)[0] or "192.168.1.1"
    env = get_env(app_dir)
    port = env.get("MIHUI_PORT", "")
    items = [
        {
            "name": "MihUI",
            "localUrl": f"http://{host}/" if host else "",
            "githubUrl": "https://github.com/KiMorev/MihUI",
        }
    ]

    xkeen_dir = Path("/opt/etc/xkeen-ui")
    if xkeen_dir.is_dir():
        xkeen_port = read_key_from_files("XKEEN_UI_PORT", [xkeen_dir / "devtools.env"]) or "8088"
        items.append(
            {
                "name": "Xkeen-UI",
                "localUrl": f"http://{host_name}:{xkeen_port}/",
                "githubUrl": "https://github.com/umarcheh001/Xkeen-UI",
            }
        )

    config_path = get_config_path(app_dir)
    config_text = config_path.read_text(encoding="utf-8", errors="replace") if config_path.is_file() else ""
    controller_port = find_external_controller_port(config_text)
    if "external-ui:" in config_text and controller_port:
        items.append(
            {
                "name": "Mihomo external-ui",
                "localUrl": f"http://{host_name}:{controller_port}/ui/",
                "githubUrl": find_external_ui_github(config_text) or "",
            }
        )

    if port and not items[0]["localUrl"]:
        items[0]["localUrl"] = f"http://{host_name}:{port}/"
    return items


def read_key_from_files(key, files):
    prefix = f"{key}="
    for path in files:
        if not path.is_file():
            continue
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.startswith(prefix):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def find_external_controller_port(config_text):
    for line in config_text.splitlines():
        stripped = line.strip()
        if stripped.startswith("external-controller:"):
            value = stripped.split(":", 1)[1].strip().strip('"').strip("'")
            if ":" in value:
                return value.rsplit(":", 1)[1]
            if value.isdigit():
                return value
    return ""


def find_external_ui_github(config_text):
    for line in config_text.splitlines():
        stripped = line.strip()
        if stripped.startswith("external-ui-url:") and "github.com/" in stripped:
            value = stripped.split(":", 1)[1].strip().strip('"').strip("'")
            return value.split("/releases/", 1)[0]
    return ""


def read_version(app_dir):
    version_file = app_dir / "VERSION"
    if version_file.is_file():
        return version_file.read_text(encoding="utf-8", errors="replace").strip() or "dev"
    return "dev"


def fetch_latest_release(repo, app_dir=None, force=False):
    with github_api_lock:
        key = (github_app_key(app_dir), repo)
        now = int(time.time())
        cached = github_release_cache.get(key)
        ttl = COMPONENT_RELEASE_CACHE_TTL if cached and cached["result"]["ok"] else GITHUB_CHECK_MIN_INTERVAL
        if force:
            ttl = GITHUB_CHECK_MIN_INTERVAL
        if cached and not cached["result"]["ok"] and cached["result"].get("retryAt"):
            ttl = min(ttl, max(0, cached["result"]["retryAt"] - cached["checkedAt"]))
        if cached and now - cached["checkedAt"] < ttl:
            return dict(cached["result"])
        try:
            data = json.loads(fetch_github_metadata(app_dir,
                f"https://api.github.com/repos/{repo}/releases/latest", 4 * 1024 * 1024).decode("utf-8"))
            result = {"ok": True, "tag": data.get("tag_name") or "", "message": ""}
        except Exception as error:
            token = read_github_token(app_dir)
            message = str(error).replace(token, "[скрыто]") if token else str(error)
            result = {"ok": False, "tag": (cached or {}).get("result", {}).get("tag", ""), "message": message,
                      "retryAt": getattr(error, "retry_at", 0) or now + GITHUB_CHECK_MIN_INTERVAL,
                      "retryable": getattr(error, "retryable", True)}
        github_release_cache[key] = {"checkedAt": now, "result": result}
        return dict(result)


def is_newer_version(latest, current):
    if current in {"", "dev"}:
        return bool(latest)
    return normalize_version(latest) > normalize_version(current)


def normalize_version(version):
    value = version.strip().lstrip("v")
    parts = []
    for item in value.split("."):
        try:
            parts.append(int(item))
        except ValueError:
            parts.append(0)
    return tuple(parts + [0] * (4 - len(parts)))


def run_update_script(app_dir):
    def report_progress(phase, progress):
        with update_lock:
            update_state["phase"] = phase
            update_state["progress"] = progress

    try:
        status, headers, body, returncode = run_cgi_script(app_dir, progress_callback=report_progress)
        message = body.decode("utf-8", "replace").strip()
        success = returncode == 0 and 200 <= int(status) < 300
    except subprocess.TimeoutExpired:
        success = False
        message = "Обновление остановлено: превышено время ожидания (5 минут)"
    except Exception as error:
        success = False
        message = f"Не удалось выполнить обновление: {error}"

    with update_lock:
        update_state.update(
            {
                "running": False,
                "ok": success,
                "phase": "complete" if success else "failed",
                "progress": 100 if success else update_state["progress"],
                "message": message or ("Обновление завершено" if returncode == 0 else "Обновление не выполнено"),
                "finishedAt": int(time.time()),
                "output": message,
            }
        )


def run_cgi_script(app_dir, progress_callback=None):
    script = app_dir / "www" / "cgi-bin" / "mihui-update"
    if not script.is_file():
        body = '{"ok":false,"message":"Скрипт обновления не найден"}\n'.encode("utf-8")
        return HTTPStatus.INTERNAL_SERVER_ERROR, [("Content-Type", "application/json")], body, 1

    env = os.environ.copy()
    env["REQUEST_METHOD"] = "POST"
    env["MIHUI_DIR"] = str(app_dir)
    command = ["/bin/sh", str(script)]
    if progress_callback is None:
        result = subprocess.run(
            command,
            cwd=str(app_dir),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=300,
            check=False,
        )
        status, headers, body = parse_cgi_response(result.stdout)
        return status, headers, body, result.returncode

    progress_file = Path(os.environ.get("TMPDIR") or "/tmp") / (
        f"mihui-update-progress-{os.getpid()}-{threading.get_ident()}"
    )
    env["MIHUI_PROGRESS_FILE"] = str(progress_file)
    process_options = {}
    if os.name == "posix":
        process_options["start_new_session"] = True
    process = subprocess.Popen(
        command,
        cwd=str(app_dir),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        **process_options,
    )
    deadline = time.monotonic() + MIHUI_UPDATE_TIMEOUT
    last_progress = ""
    try:
        while process.poll() is None:
            last_progress = report_update_progress(progress_file, progress_callback, last_progress)
            if time.monotonic() >= deadline:
                output = terminate_update_process(process)
                raise subprocess.TimeoutExpired(command, MIHUI_UPDATE_TIMEOUT, output=output)
            time.sleep(0.2)
        output, _ = process.communicate()
        report_update_progress(progress_file, progress_callback, last_progress)
    finally:
        try:
            progress_file.unlink()
        except OSError:
            pass

    status, headers, body = parse_cgi_response(output)
    return status, headers, body, process.returncode


def terminate_update_process(process):
    if process.poll() is None:
        try:
            if os.name == "posix":
                os.killpg(process.pid, signal.SIGTERM)
            else:
                process.terminate()
        except ProcessLookupError:
            pass

    try:
        output, _ = process.communicate(timeout=3)
        return output
    except subprocess.TimeoutExpired:
        if os.name == "posix":
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        else:
            process.kill()
        output, _ = process.communicate()
        return output


def report_update_progress(progress_file, callback, previous=""):
    try:
        value = progress_file.read_text(encoding="utf-8").strip()
    except OSError:
        return previous
    if not value or value == previous:
        return previous

    phase, _, raw_progress = value.partition("\t")
    if phase not in {"download", "extract", "replace", "verify"}:
        return previous
    try:
        progress = max(0, min(100, int(raw_progress))) if raw_progress else None
    except ValueError:
        progress = None
    callback(phase, progress)
    return value


def parse_cgi_response(raw):
    separator = b"\r\n\r\n" if b"\r\n\r\n" in raw else b"\n\n"
    if separator in raw:
        header_bytes, body = raw.split(separator, 1)
    else:
        return HTTPStatus.OK, [("Content-Type", "application/json")], raw

    status = HTTPStatus.OK
    headers = []
    for line in header_bytes.decode("iso-8859-1", "replace").splitlines():
        if ":" not in line:
            continue
        name, value = line.split(":", 1)
        name = name.strip()
        value = value.strip()
        if name.lower() == "status":
            try:
                status = int(value.split()[0])
            except (ValueError, IndexError):
                status = HTTPStatus.INTERNAL_SERVER_ERROR
        else:
            headers.append((name, value))
    return status, headers, body


def snapshot_update_state(app_dir=None):
    if app_dir is not None:
        try:
            result = json.loads((app_dir / "update-result.json").read_text(encoding="utf-8"))
            if (isinstance(result, dict) and result.get("phase") in {"verify", "complete", "failed"}
                    and 0 <= time.time() - result["finishedAt"] < 600):
                return result
        except (OSError, ValueError, TypeError, KeyError):
            pass
    with update_lock:
        return dict(update_state)


def initialize_update_state(app_dir):
    if (app_dir / "update-result.json").is_file():
        # The updater persists its actual outcome; VERSION mtime alone is not proof of success.
        return
    version_file = app_dir / "VERSION"
    try:
        modified_at = int(version_file.stat().st_mtime)
    except OSError:
        return

    if int(time.time()) - modified_at > 180:
        return

    version = read_version(app_dir)
    message = f"MihUI обновлён до {version}" if version else "MihUI обновлён"
    with update_lock:
        update_state.update(
            {
                "running": False,
                "ok": True,
                "phase": "complete",
                "progress": 100,
                "message": message,
                "startedAt": None,
                "finishedAt": modified_at,
                "output": message,
            }
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int)
    parser.add_argument("--app-dir", required=True)
    parser.add_argument("--setup-rci", action="store_true")
    args = parser.parse_args()

    app_dir = Path(args.app_dir).resolve()
    if args.setup_rci:
        print(ensure_rci_token(app_dir)["message"], flush=True)
        return
    if args.port is None:
        parser.error("--port is required unless --setup-rci is used")
    www_dir = app_dir / "www"
    initialize_update_state(app_dir)
    initialize_resource_monitor(app_dir)
    initialize_whitelist_monitor(app_dir)
    initialize_dns_protection(app_dir)
    initialize_dns_lab(app_dir)
    threading.Thread(target=ensure_rci_token, args=(app_dir,), daemon=True).start()

    handler = lambda *handler_args, **handler_kwargs: MihuiHandler(
        *handler_args,
        directory=str(www_dir),
        **handler_kwargs,
    )
    MihuiHandler.app_dir = app_dir

    server = ThreadingHTTPServer((args.host, args.port), handler)
    print(f"MihUI listening on {args.host}:{args.port}, app_dir={app_dir}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
