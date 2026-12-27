"""Show one mouse-only Windows test prompt in an isolated process."""

import json
import sys
import time


def click_choice(text, deadline, *, start=False):
    """A fresh, mouse-only form. A keypress or a previous click cannot confirm it."""
    import tkinter as tk
    from tkinter import ttk

    window = tk.Tk()
    window.withdraw()
    selected = None
    pressed = None
    timer = None
    try:
        window.title("Dits desktop check")
        window.attributes("-topmost", True)
        panel = ttk.Frame(window, padding=22)
        panel.pack(fill="both", expand=True)
        heading = "Dits desktop check" if start else "Review the exact Dits request"
        ttk.Label(panel, text=heading, font=("Segoe UI", 15, "bold")).pack(anchor="w")
        ttk.Label(panel, text=text, font=("Segoe UI", 11), wraplength=540,
                  justify="left").pack(fill="x", pady=14)
        notice = ttk.Label(panel)
        notice.pack(anchor="w")
        row = ttk.Frame(panel)
        row.pack(fill="x", pady=(15, 0))

        def arm(event):
            nonlocal pressed
            pressed = event.widget if ready <= time.monotonic() < deadline else None

        def release(event, result):
            nonlocal selected, pressed
            button, pressed = pressed, None
            if (button is event.widget and time.monotonic() < deadline
                    and window.winfo_containing(event.x_root, event.y_root) is button):
                selected = result
                window.quit()

        choices = [("Begin checks", "begin")] if start else [("Decline", "decline"), ("Accept", "accept")]
        buttons = []
        for label, value in choices:
            button = ttk.Button(row, text=label, takefocus=False, width=18)
            button.state(["disabled"])
            button.pack(side="left", padx=(0, 12))
            # No default or keyboard command. Only a press and release on the
            # same visible button can return a decision.
            button.bind("<ButtonPress-1>", arm)
            button.bind("<ButtonRelease-1>", lambda e, result=value: release(e, result))
            buttons.append(button)
        window.protocol("WM_DELETE_WINDOW", window.quit)
        window.bind("<Escape>", lambda _: window.quit())
        window.update_idletasks()
        x = max(0, (window.winfo_screenwidth() - window.winfo_reqwidth()) // 2)
        y = max(0, (window.winfo_screenheight() - window.winfo_reqheight()) // 2)
        window.geometry(f"+{x}+{y}")
        window.deiconify()
        ready = time.monotonic() + 1

        def tick():
            nonlocal timer
            now = time.monotonic()
            if now >= deadline:
                window.quit()
                return
            if now >= ready:
                for button in buttons:
                    button.state(["!disabled"])
            notice.configure(text=f"Click to choose. Closes in {int(deadline - now) + 1} seconds.")
            timer = window.after(200, tick)

        timer = window.after(0, tick)
        window.mainloop()
        return selected if time.monotonic() < deadline else None
    finally:
        if timer is not None:
            window.after_cancel(timer)
        window.destroy()


if __name__ == "__main__":
    text, deadline, start = json.load(sys.stdin.buffer)
    if time.monotonic() < deadline:
        choice = click_choice(text, deadline, start=start)
        if choice is not None:
            sys.stdout.buffer.write(choice.encode("ascii"))
