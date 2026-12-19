import { ApiError } from '@trendly/api-client';
import {
  useCallback,
  useEffect,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

type Load<T> = { kind: 'loading' } | { kind: 'failed'; message: string } | { kind: 'ready'; data: T };

/** Loads data for a screen. Pass a function that stays the same between renders. */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<Load<T>>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    load()
      .then((data) => live && setState({ kind: 'ready', data }))
      .catch((error: unknown) => live && setState({ kind: 'failed', message: messageOf(error) }));
    return () => {
      live = false;
    };
  }, [load, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback((data: T) => setState({ kind: 'ready', data }), []);
  return { state, reload, setData };
}

export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'The server could not be reached. Try again.';
}

/** Shows the loading and failed states, and the children once the data is there. */
export function Loaded<T>({
  state,
  reload,
  children,
}: {
  state: Load<T>;
  reload: () => void;
  children: (data: T) => ReactNode;
}) {
  if (state.kind === 'ready') return children(state.data);
  if (state.kind === 'loading') return <p>Loading…</p>;
  return (
    <div role="alert" className="problem">
      <p>{state.message}</p>
      <button type="button" onClick={reload}>
        Try again
      </button>
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  /** Fixed text beside the box, such as ₹ or g. */
  unit?: string;
}

/** A labelled input whose hint and error are read out with it. A password box also gets a Show button. */
export function Field({ label, hint, error, unit, ...input }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = input.type === 'password';
  const box = (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={hint || error ? `${id}-note` : undefined}
      {...input}
      {...(isPassword && shown && { type: 'text', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false })}
    />
  );
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {unit && <span className="unit"> ({unit})</span>}
      </label>
      {isPassword ? (
        <div className="password">
          {box}
          <button type="button" onClick={() => setShown(!shown)}>
            {shown ? 'Hide' : 'Show'}
            <span className="visually-hidden"> password</span>
          </button>
        </div>
      ) : (
        box
      )}
      {(error ?? hint) && (
        <p id={`${id}-note`} className={error ? 'field-error' : 'hint'}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

interface Labelled {
  label: string;
  hint?: string;
  error?: string;
}

function Labelled({ id, label, hint, error, children }: Labelled & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {(error ?? hint) && (
        <p id={`${id}-note`} className={error ? 'field-error' : 'hint'}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
const noteProps = (id: string, { hint, error }: Labelled) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': hint || error ? `${id}-note` : undefined,
});

/** A labelled list to pick from. Its options are the children. */
export function Select({ label, hint, error, ...select }: Labelled & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  const words = { label, hint, error };
  return (
    <Labelled id={id} {...words}>
      <select {...noteProps(id, words)} {...select} />
    </Labelled>
  );
}

/** A labelled box for longer text. */
export function TextArea({ label, hint, error, ...area }: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const words = { label, hint, error };
  return (
    <Labelled id={id} {...words}>
      <textarea {...noteProps(id, words)} {...area} />
    </Labelled>
  );
}

/** Messages for the boxes of a form, by field name. */
export type Errors = Partial<Record<string, string>>;
export const firstErrors = (issues: { path: PropertyKey[]; message: string }[]): Errors =>
  Object.fromEntries(issues.toReversed().map((issue) => [String(issue.path[0]), issue.message]));

/** A typed whole number, or NaN. */
export const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : Number.NaN);

export interface Notice {
  kind: 'done' | 'problem';
  text: string;
}

/** The result of the last save. Always on the page, so screen readers hear it change. */
export function NoticeLine({ notice }: { notice: Notice | null }) {
  return (
    <div role="status">{notice && <p className={notice.kind === 'done' ? 'done' : 'problem'}>{notice.text}</p>}</div>
  );
}
