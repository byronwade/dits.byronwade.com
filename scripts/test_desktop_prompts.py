"""Test the operator relay with a fake terminal. No desktop or repository access."""
import contextlib
import io
import sys
import unittest
from unittest.mock import Mock, patch

import test_desktop_interactive as desktop


class PromptTests(unittest.TestCase):
    def setUp(self):
        self.case = desktop.Interactive(None, None, read_only=False)
        self.case.pending = ("test", "fixture", "exact form")
        self.form = {"threadId": "test", "serverName": "fixture", "message": "exact form",
                     "requestedSchema": {"properties": {"confirm": {"type": "boolean"}}}}
        self.console = Mock()
        self.enterContext(patch.dict(sys.modules, {"msvcrt": self.console}))
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))

    def test_both_exact_replies_and_no_replay(self):
        for reply in ("accept", "decline"):
            with self.subTest(reply=reply):
                self.case.pending = ("test", "fixture", "exact form")
                self.console.kbhit.side_effect = [False] + [True] * (len(reply) + 1)
                self.console.getwch.side_effect = reply + "\r"
                expected = {"action": reply}
                if reply == "accept":
                    expected["content"] = {"confirm": True}
                self.assertEqual(self.case.answer(self.form), expected)
                self.assertEqual(self.case.answer(self.form), {"action": "cancel"})
        self.assertEqual(self.case.decisions, ["accept", "decline"])

    def test_expiry_without_an_enter_key_releases_the_prompt(self):
        self.console.kbhit.return_value = False
        with patch.object(desktop.time, "monotonic", side_effect=[0, 89, 90]), \
             patch.object(desktop.time, "sleep"):
            self.assertEqual(self.case.answer(self.form), {"action": "cancel"})
        self.console.getwch.assert_not_called()
        self.assertEqual(self.case.decisions, [])

    def test_late_acceptance_is_discarded(self):
        with patch.object(desktop, "operator_decision", return_value="accept"), \
             patch.object(desktop.time, "monotonic", side_effect=[0, 90]):
            self.assertEqual(self.case.answer(self.form), {"action": "cancel"})
        self.assertEqual(self.case.decisions, [])

    def test_changed_target_and_typeahead_cannot_confirm(self):
        self.assertEqual(self.case.answer({**self.form, "message": "other"}), {"action": "cancel"})
        self.console.kbhit.assert_not_called()
        self.case.pending = ("test", "fixture", "exact form")
        self.console.kbhit.return_value = True
        self.assertEqual(self.case.answer(self.form), {"action": "cancel"})
        self.console.getwch.assert_not_called()
        self.assertEqual(self.case.decisions, [])


if __name__ == "__main__":
    unittest.main()
