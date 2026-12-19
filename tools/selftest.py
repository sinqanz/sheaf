#!/usr/bin/env python3
"""Runs Sheaf's built-in self-test in the real app and checks the result.

    python3 tools/selftest.py src-tauri/target/debug/sheaf [--xvfb]

Sheaf, started with `--self-test <folder>`, saves and reads files, draws pages, merges, splits,
numbers and converts PDFs inside its own window, writes <folder>/selftest.json and quits.
`--xvfb` runs it on a virtual screen, for Linux machines without one.
"""
import json
import os
import subprocess
import sys
import tempfile

# Windows consoles often can't print characters like "→" in their old code page.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

exe = sys.argv[1]
folder = tempfile.mkdtemp(prefix="sheaf-selftest-")
command = [exe, "--self-test", folder]
if "--xvfb" in sys.argv:
    command = ["xvfb-run", "-a"] + command

try:
    subprocess.run(command, timeout=240)
except subprocess.TimeoutExpired:
    print("Sheaf didn't finish its self-test within 4 minutes.")

report = os.path.join(folder, "selftest.json")
if not os.path.exists(report):
    print("Sheaf didn't write a self-test report.")
    sys.exit(1)

with open(report, encoding="utf-8") as f:
    data = json.load(f)
for step in data["steps"]:
    first_line = step["detail"].splitlines()[0][:200] if step["detail"] else ""
    print(f"{'PASS' if step['ok'] else 'FAIL'}  {step['name']}  ·  {first_line}")
print(f"\nWeb view: {data.get('userAgent')}")
for message in data.get("errors", []):
    print(f"  {message}")
passed = sum(s["ok"] for s in data["steps"])
print(f"\n{passed} of {len(data['steps'])} checks passed.")
sys.exit(0 if data["ok"] else 1)
