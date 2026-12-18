import hashlib
import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from scripts import download_models


class DownloadTests(unittest.TestCase):
    def test_bad_second_download_preserves_installed_files(self):
        with TemporaryDirectory() as directory:
            models = Path(directory)
            hashes = {name: hashlib.sha256(name.encode()).hexdigest() for name in download_models.SHA256}
            for name in hashes:
                (models / name).write_bytes(b"installed")
            first, second, *_ = hashes
            with (
                patch.object(download_models, "SHA256", hashes),
                patch.object(download_models, "urlopen", side_effect=[BytesIO(first.encode()), BytesIO(b"bad")]),
                self.assertRaisesRegex(ValueError, second),
            ):
                download_models.install_models(models)
            self.assertEqual(set(models.iterdir()), {models / name for name in hashes})
            for name in hashes:
                self.assertEqual((models / name).read_bytes(), b"installed")
