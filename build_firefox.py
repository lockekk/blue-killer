"""Build the Firefox extension and its source archive with Python 3.9+."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
FILES = (
    'manifest.json', 'LICENSE', 'filter.js', 'filter.css', 'rules.js',
    'counts.js', 'status.js', 'report.html', 'report.js', 'language.js',
    'icons/blue-killer.svg', 'icons/16.png', 'icons/24.png', 'icons/32.png',
    'icons/48.png', 'icons/64.png', 'icons/128.png',
)


def firefox_files(source):
    manifest = json.loads(source['manifest.json'])
    del manifest['minimum_chrome_version']
    worker = manifest['background'].pop('service_worker')
    manifest['background']['scripts'] = [worker]
    data = json.dumps(manifest, indent=2, ensure_ascii=False) + '\n'
    return {**source, 'manifest.json': data.encode('utf-8')}


def write_zip(path, files):
    with ZipFile(path, 'w') as archive:
        for name, content in files.items():
            # Fix timestamps, platform and regular-file permissions across hosts.
            info = ZipInfo(name)
            info.create_system = 3  # Unix
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED)
    print(path)


if __name__ == '__main__':
    source = {name: (ROOT / name).read_bytes() for name in FILES}
    version = json.loads(source['manifest.json'])['version']
    dist = ROOT / 'dist'
    dist.mkdir(exist_ok=True)
    write_zip(dist / f'blue-killer-{version}-firefox.zip', firefox_files(source))
    source['build_firefox.py'] = Path(__file__).read_bytes()
    source['README.md'] = (
        'Run `python3 build_firefox.py` with Python 3.9 or later in this folder.\n'
        'The Firefox extension ZIP is written to `dist/`. No dependencies are needed.\n'
    ).encode('utf-8')
    write_zip(dist / f'blue-killer-{version}-source.zip', source)
