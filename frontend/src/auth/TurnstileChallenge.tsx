import { useEffect, useRef, useState } from "react";

type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

function getWidget(): Widget | undefined {
  return (window as Window & { turnstile?: Widget }).turnstile;
}

let scriptPromise: Promise<Widget> | undefined;

function loadWidget(): Promise<Widget> {
  const loaded = getWidget();
  if (loaded) return Promise.resolve(loaded);
  if (!scriptPromise) {
    scriptPromise = new Promise<Widget>((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      const fail = () => {
        script.remove();
        reject(new Error("Security verification unavailable"));
      };
      const timer = window.setTimeout(fail, 15000);
      script.onload = () => {
        window.clearTimeout(timer);
        const widget = getWidget();
        if (widget) resolve(widget);
        else fail();
      };
      script.onerror = () => {
        window.clearTimeout(timer);
        fail();
      };
      document.head.appendChild(script);
    }).catch((error: unknown) => {
      scriptPromise = undefined;
      throw error;
    });
  }
  return scriptPromise;
}

interface Props {
  siteKey: string;
  onToken: (token: string) => void;
  label: string;
  errorLabel: string;
  retryLabel: string;
}

export function TurnstileChallenge({
  siteKey,
  onToken,
  label,
  errorLabel,
  retryLabel,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let id: string | undefined;
    let api: Widget | undefined;
    onToken("");
    loadWidget()
      .then((widget) => {
        if (!active || !container.current) return;
        api = widget;
        id = widget.render(container.current, {
          sitekey: siteKey,
          action: "login",
          callback: (token: string) => {
            if (active) onToken(token);
          },
          "expired-callback": () => {
            if (active) {
              onToken("");
              setFailed(true);
            }
          },
          "error-callback": () => {
            if (active) {
              onToken("");
              setFailed(true);
            }
          },
        });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (id !== undefined) api?.remove(id);
    };
  }, [siteKey, onToken, attempt]);

  return (
    <fieldset aria-label={label}>
      <div ref={container} />
      {failed && (
        <div role="alert">
          <p>{errorLabel}</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {retryLabel}
          </button>
        </div>
      )}
    </fieldset>
  );
}
