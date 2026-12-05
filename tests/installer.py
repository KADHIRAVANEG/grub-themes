"""Exercise real installer subprocesses against a disposable filesystem."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]


class InstallerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="gorgeous-tests-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.defaults = self.root / "etc/default/grub"
        self.cfg = self.root / "boot/grub/grub.cfg"
        self.refind = self.root / "boot/efi/EFI/refind"
        self.defaults.parent.mkdir(parents=True)
        self.cfg.parent.mkdir(parents=True)
        self.refind.mkdir(parents=True)
        self.defaults.write_text('GRUB_TIMEOUT="3"\n')
        self.cfg.write_text("original generated config\n")
        (self.refind / "refind.conf").write_text("timeout 20\ninclude custom.conf\n")
        self.update = self.root / "update-grub"
        self.update.write_text('#!/bin/bash\nprintf "regenerated\\n" > "$GORGEOUS_ROOT/boot/grub/grub.cfg"\nexit "${FAIL_UPDATE:-0}"\n')
        self.update.chmod(0o755)
        self.env = dict(os.environ, GORGEOUS_ROOT=str(self.root), GORGEOUS_UPDATE_CMD=str(self.update))

    def run_installer(self, *args, fail=False, env=None):
        result = subprocess.run(["bash", str(REPO / "install.sh"), *args], env=env or self.env, capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, not fail, result.stdout + result.stderr)
        return result

    def test_install_reinstall_and_original_backup(self):
        self.run_installer("miku")
        self.run_installer("-t", "7", "miku")
        self.assertIn('GRUB_TIMEOUT="7"', self.defaults.read_text())
        self.assertEqual(Path(str(self.defaults) + ".gorgeous.bak").read_text(), 'GRUB_TIMEOUT="3"\n')
        self.assertFalse(list(self.root.rglob(".gorgeous-*")))

    def test_failed_install_restores_defaults_and_generated_config(self):
        self.run_installer("miku", fail=True, env=dict(self.env, FAIL_UPDATE="1"))
        self.assertEqual(self.defaults.read_text(), 'GRUB_TIMEOUT="3"\n')
        self.assertEqual(self.cfg.read_text(), "original generated config\n")
        self.assertFalse((self.cfg.parent / "themes/miku").exists())

    def test_failed_reinstall_restores_previous_assets(self):
        self.run_installer("miku")
        marker = self.cfg.parent / "themes/miku/marker"
        marker.write_text("preserve")
        before = self.defaults.read_bytes()
        self.run_installer("miku", fail=True, env=dict(self.env, FAIL_UPDATE="1"))
        self.assertEqual(marker.read_text(), "preserve")
        self.assertEqual(self.defaults.read_bytes(), before)

    def test_failed_uninstall_does_not_purge(self):
        self.run_installer("miku")
        before = self.defaults.read_bytes(), self.cfg.read_bytes()
        self.run_installer("-u", "--purge", fail=True, env=dict(self.env, FAIL_UPDATE="1"))
        self.assertEqual((self.defaults.read_bytes(), self.cfg.read_bytes()), before)
        self.assertTrue((self.cfg.parent / "themes/miku/theme.txt").exists())

    def test_uninstall_then_purge(self):
        self.run_installer("miku")
        self.run_installer("-u", "--purge")
        self.assertEqual(self.defaults.read_text(), 'GRUB_TIMEOUT="3"\n')
        self.assertFalse((self.cfg.parent / "themes/miku").exists())

    def test_failed_install_removes_new_generated_config(self):
        self.cfg.unlink()
        self.run_installer("miku", fail=True, env=dict(self.env, FAIL_UPDATE="1"))
        self.assertFalse(self.cfg.exists())

    def test_refind_switch_and_uninstall_preserve_user_includes(self):
        self.run_installer("-r", "nimbus")
        self.run_installer("-r", "ben")
        conf = self.refind / "refind.conf"
        self.assertEqual(conf.read_text().count("# BEGIN Gorgeous GRUB"), 1)
        self.assertNotIn("themes/nimbus/", conf.read_text())
        self.assertIn("themes/ben/", conf.read_text())
        self.run_installer("--uninstall-refind")
        self.assertNotIn("themes/ben/", conf.read_text())
        self.assertIn("include custom.conf", conf.read_text())

    def test_refind_requires_config(self):
        (self.refind / "refind.conf").unlink()
        self.run_installer("-r", "nimbus", fail=True)
        self.assertFalse((self.refind / "themes").exists())

    def test_invalid_slugs_are_rejected(self):
        for slug in ["../nimbus", "nimbus/../../tmp", "x;touch bad", "-x"]:
            with self.subTest(slug=slug):
                self.run_installer("-r", slug, fail=True)

    def test_refind_config_failure_rolls_back_swapped_assets(self):
        self.run_installer("-r", "nimbus")
        conf = self.refind / "refind.conf"
        original = conf.read_bytes()
        marker = self.refind / "themes/nimbus/marker"
        marker.write_text("old assets")
        bindir = self.root / "bin"
        bindir.mkdir()
        sed = bindir / "sed"
        sed.write_text('#!/bin/bash\nexit 1\n')
        sed.chmod(0o755)
        self.run_installer("-r", "nimbus", fail=True, env=dict(self.env, PATH=f"{bindir}:{self.env['PATH']}"))
        self.assertEqual(conf.read_bytes(), original)
        self.assertEqual(marker.read_text(), "old assets")

    def test_refind_legacy_migration_preserves_other_includes(self):
        conf = self.refind / "refind.conf"
        conf.write_text("include custom.conf\n# Gorgeous rEFInd Theme\ninclude themes/nimbus/refind/theme.conf\ninclude themes/private/theme.conf\n")
        self.run_installer("-r", "ben")
        self.assertNotIn("themes/nimbus", conf.read_text())
        self.assertIn("themes/private/theme.conf", conf.read_text())
        self.assertEqual(conf.read_text().count("themes/ben"), 1)

    def test_failed_restore_retains_recovery_snapshots(self):
        bindir = self.root / "bin"
        bindir.mkdir()
        cp = bindir / "cp"
        cp.write_text('#!/bin/bash\nif [[ "${3:-}" == */.gorgeous-tx.*/defaults ]]; then exit 1; fi\nexec /usr/bin/cp "$@"\n')
        cp.chmod(0o755)
        result = self.run_installer("miku", fail=True, env=dict(self.env, FAIL_UPDATE="1", PATH=f"{bindir}:{self.env['PATH']}"))
        self.assertIn("rollback incomplete", result.stdout)
        snapshots = list(self.defaults.parent.glob(".gorgeous-tx.*/defaults"))
        self.assertEqual(len(snapshots), 1)
        self.assertEqual(snapshots[0].read_text(), 'GRUB_TIMEOUT="3"\n')

    def test_purge_retains_theme_used_by_restored_config(self):
        theme_path = self.cfg.parent / "themes/miku/theme.txt"
        self.defaults.write_text(f'GRUB_THEME="{theme_path}"\n')
        self.run_installer("miku")
        self.run_installer("-u", "--purge")
        self.assertTrue(theme_path.exists())

    def test_copy_failure_leaves_active_refind_untouched(self):
        self.run_installer("-r", "nimbus")
        conf = (self.refind / "refind.conf").read_bytes()
        bindir = self.root / "bin"
        bindir.mkdir()
        cp = bindir / "cp"
        cp.write_text('#!/bin/bash\nif [[ "$1" == -rL ]]; then exit 1; fi\nexec /usr/bin/cp "$@"\n')
        cp.chmod(0o755)
        self.run_installer("-r", "nimbus", fail=True, env=dict(self.env, PATH=f"{bindir}:{self.env['PATH']}"))
        self.assertEqual((self.refind / "refind.conf").read_bytes(), conf)
        self.assertTrue((self.refind / "themes/nimbus/theme.txt").is_file())


if __name__ == "__main__":
    unittest.main(verbosity=2)
