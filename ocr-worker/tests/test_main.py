import unittest
from unittest.mock import patch

import main


class PersianNormalizationTests(unittest.TestCase):
    def test_arabic_letters_are_normalized(self):
        self.assertEqual(main.normalize_fa("ي ك ى"), "ی ک ی")

    def test_tatweel_and_directional_controls_are_removed(self):
        self.assertEqual(main.normalize_fa("مـ‏تن"), "متن")

    def test_whitespace_is_normalized_without_merging_lines(self):
        self.assertEqual(main.normalize_fa("الف   ب\n  ج"), "الف ب\nج")

    def test_external_provider_is_disabled_by_default(self):
        with patch.object(main, "FARSIHOOSH_ENABLED", False), patch.object(
            main.urllib.request, "urlopen"
        ) as urlopen:
            result = main.farsihoosh_image_ocr(b"fake-image", "sample.png")
            self.assertIsNone(result)
            urlopen.assert_not_called()


if __name__ == "__main__":
    unittest.main()
