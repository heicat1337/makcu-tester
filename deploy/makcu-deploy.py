"""Run as makcu-deploy under systemd. Only deploy the public main branch."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time

REPO = "https://github.com/heicat1337/makcu-tester.git"
SITE = Path("/var/www/makcu.dma.sale/releases")
CURRENT = SITE / "current"
FAILED = Path.home() / "last-failure"
SHA = re.compile("[0-9a-f]{40}")


def main_revision():
    result = subprocess.check_output(
        ["git", "ls-remote", "--exit-code", REPO, "refs/heads/main"],
        text=True, timeout=30,
    )
    revision = result.split()[0]
    if not SHA.fullmatch(revision):
        raise ValueError("Invalid GitHub revision")
    return revision


def build(src, revision):
    subprocess.run(["git", "clone", "--quiet", "--depth=1", "--branch=main",
                    "--single-branch", REPO, src], check=True, timeout=90)
    if subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=src, text=True).strip() != revision:
        return None
    subprocess.run(["npm", "ci", "--ignore-scripts", "--prefer-offline",
                    "--no-audit", "--no-fund"], cwd=src, check=True)
    subprocess.run(["npm", "test", "--", "--watchAll=false", "--runInBand"], cwd=src, check=True)
    subprocess.run(["npm", "run", "build"], cwd=src, check=True)
    output = src / "build"
    if output.is_symlink() or any(p.is_symlink() for p in output.rglob("*")):
        raise ValueError("Unexpected symlink in build")
    entries = json.loads((output / "asset-manifest.json").read_text())["entrypoints"]
    html = (output / "index.html").read_text()
    if not entries or not any(path.endswith(".js") for path in entries):
        raise ValueError("Missing JavaScript entrypoint")
    for name in entries:
        if not name.startswith("static/") or ".." in Path(name).parts or name not in html:
            raise ValueError("Invalid entrypoint")
        if not (output / name).is_file() or not (output / name).stat().st_size:
            raise ValueError("Missing entrypoint file")
    (output / "revision.txt").write_text(revision + "\n")
    return entries


def switch(link, revision):
    temp = SITE / ".next"
    temp.unlink(missing_ok=True)
    temp.symlink_to(revision)
    os.replace(temp, link)


def publish(output, revision, previous, entries):
    if main_revision() != revision:
        print("main changed during build, skipping", revision)
        return

    target = SITE / revision
    if not target.exists():
        with tempfile.TemporaryDirectory(dir=SITE) as temp:
            stage = Path(temp) / "site"
            shutil.copytree(output, stage, ignore=shutil.ignore_patterns("*.map"))
            stage.rename(target)

    switch(SITE / "previous", previous)
    switch(CURRENT, revision)
    try:
        for name in ["revision.txt", "index.html", *entries]:
            data = subprocess.check_output([
                "curl", "--fail", "--silent", "--show-error", "--max-time", "10",
                "--resolve", "makcu.dma.sale:443:127.0.0.1",
                "https://makcu.dma.sale/" + ("" if name == "index.html" else name),
            ])
            if data != (target / name).read_bytes():
                raise ValueError("Origin mismatch for " + name)
    except Exception:
        switch(CURRENT, previous)
        shutil.rmtree(target)
        print("Origin check failed, restored", previous)
        raise

    print("Published and verified", revision)
    for path in SITE.iterdir():
        if SHA.fullmatch(path.name) and path.name not in (previous, revision):
            shutil.rmtree(path)


def main():
    revision = main_revision()
    previous = str(CURRENT.readlink())
    if not SHA.fullmatch(previous) or not (CURRENT / "index.html").is_file():
        raise ValueError("Invalid current release")
    if previous == revision:
        return
    # Avoid rebuilding a broken commit every minute. New commits bypass the delay.
    if (FAILED.exists() and FAILED.read_text() == revision
            and time.time() - FAILED.stat().st_mtime < 600):
        return
    print("Deploying", revision)
    try:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "source"
            entries = build(src, revision)
            if entries:
                publish(src / "build", revision, previous, entries)
    except Exception:
        FAILED.write_text(revision)
        raise
    FAILED.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
