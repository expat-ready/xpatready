// SHOW-PASSWORD (founder, 18 Dec; Lead 13's brief): one password field with a Show / Hide button, for the staff sign-up,
// sign-in and set-password screens (the client portal's own PasswordField, portal/frame.tsx, is the same pattern: BR-4,
// GOV.UK Password input).
// * A drop-in for `<Input type="password">` inside `<Field>`: Field's id, aria-invalid and aria-describedby reach the
//   input, and the ref is the input's, so focus() and the screens' own field checks work unchanged.
// * The button: type="button" (never submits), its name "Show password" / "Hide password" from its own words (visible
//   "Show" / "Hide", then " password" for screen readers only, WCAG 2.5.3), aria-pressed, aria-controls the input; a native
//   button, so Tab, Enter and Space work. No aria-label: Playwright's getByLabel("Password") also matches aria-label, so
//   one would make every walk that fills the field by its label find two elements (j_19, j_90, j_100, check_signup_soon …).
// * Only `type` changes: autocomplete, name, value and every other attribute stay what the screen gave, so password
//   managers keep working. The field goes back to hidden when its form is submitted (as GOV.UK's does).
// * The value is never read here, never logged and never stored.
import * as React from "react";
import { cn } from "@/lib/utils";
import { Button, Input } from "@/components/ui/controls";

export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<React.ComponentProps<"input">, "type">>(
  function PasswordInput({ className, ...props }, ref) {
    const [shown, setShown] = React.useState(false);
    const input = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => input.current as HTMLInputElement, []);
    React.useEffect(() => {
      const form = input.current?.form;
      if (!form) return;
      const hide = () => setShown(false);
      form.addEventListener("submit", hide);
      return () => form.removeEventListener("submit", hide);
    }, []);
    return (
      <div className="flex items-stretch gap-2" data-password-input>
        <Input ref={input} {...props} type={shown ? "text" : "password"} spellCheck={false} autoCapitalize="none" className={cn("min-w-0 flex-1", className)} />
        <Button type="button" variant="secondary" className="h-auto min-w-16 shrink-0" aria-pressed={shown} aria-controls={props.id}
          onClick={() => setShown((s) => !s)} data-password-toggle>
          {shown ? "Hide" : "Show"}<span className="sr-only"> password</span>
        </Button>
      </div>
    );
  });
