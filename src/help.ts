// The help popup. Port of help.c, with the original texts.
import doc from "./help/doc.txt";
import man from "./help/man.txt";
import quick from "./help/quick.txt";

export function setupHelp(openButton: HTMLElement, dialog: HTMLDialogElement): void {
  const text = dialog.querySelector<HTMLElement>("pre")!;
  const on = (id: string, action: () => void) =>
    dialog.querySelector(`#${id}`)!.addEventListener("click", action);
  const show = (content: string) => () => {
    text.textContent = content;
    text.scrollTop = 0;
  };

  text.textContent = quick;
  on("helpQuick", show(quick));
  on("helpMan", show(man));
  on("helpDoc", show(doc));
  on("helpQuit", () => dialog.close());
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "Escape") dialog.close();
  });
  // Not modal, so the simulation stays usable (XtGrabNone in the original).
  openButton.addEventListener("click", () => {
    if (!dialog.open) dialog.show();
  });
}
