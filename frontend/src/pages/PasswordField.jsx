import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordField({ registration, error, autoComplete, id = "password" }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete}
        className={`field pr-10 ${error ? "field-error" : ""}`} {...registration} />
      <button type="button" onClick={() => setShow((s) => !s)}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 grid place-items-center size-7 rounded-md text-muted hover:text-fg"
        aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
