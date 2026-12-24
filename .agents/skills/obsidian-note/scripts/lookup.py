"""Read-only vault lookup. Requires Python 3 and PyYAML."""
import argparse
import json
import os
from pathlib import Path
import re
import yaml

def metadata(path):
    with path.open(encoding="utf-8-sig") as stream:
        if stream.readline().strip() != "---":
            return {}
        lines = []
        for line in stream:
            if line.strip() == "---":
                data = yaml.safe_load("".join(lines)) or {}
                if isinstance(data, dict):
                    return data
                break
            lines.append(line)
    raise ValueError("invalid front matter")

def lookup(root, keys, tags):
    root = root.expanduser().resolve(strict=True)
    if not root.is_dir():
        raise NotADirectoryError(root)
    keys = {key.strip().casefold() for key in keys if key.strip()}
    tags = {tag.casefold().lstrip("#") for tag in tags}
    results = {"matches": [], "related": [], "unreadable": [], "folders": []}
    def failed(error):
        results["unreadable"].append(str(Path(error.filename).relative_to(root)))
    for folder, dirs, files in os.walk(root, onerror=failed):
        parent = Path(folder)
        dirs[:] = sorted(d for d in dirs if not d.startswith(".")
                         and d.casefold() not in {"模板", "templates", "template", "node_modules"}
                         and not (parent/d).is_symlink())
        if parent == root:
            results["folders"] = dirs.copy()
        for name in sorted(files):
            path = parent/name
            if name.startswith(".") or path.suffix.lower() != ".md" or path.is_symlink():
                continue
            rel = path.relative_to(root).as_posix()
            try:
                data = metadata(path)
            except (OSError, ValueError, yaml.YAMLError):
                results["unreadable"].append(rel)
                continue
            ids = [rel, name, path.stem, data.get("title"), data.get("slug")]
            if keys.intersection(str(v).strip().casefold() for v in ids if v):
                results["matches"].append(rel)
                continue
            labels = data.get("tags") or []
            if isinstance(labels, str):
                labels = re.split(r"[,，\s]+", labels)
            if isinstance(labels, list):
                score = len(tags.intersection(str(t).casefold().lstrip("#") for t in labels))
                if score:
                    results["related"].append((score, rel))
    results["related"] = [p for _, p in sorted(results["related"], key=lambda x: (-x[0], x[1]))[:5]]
    return results

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("keys", nargs="+", help="title, slug, filename or relative path")
    parser.add_argument("--vault", type=Path, default=os.getenv("VAULT") or "~/obsidian")
    parser.add_argument("--tag", action="append", default=[])
    args = parser.parse_args()
    print(json.dumps(lookup(args.vault, args.keys, args.tag), ensure_ascii=False))
