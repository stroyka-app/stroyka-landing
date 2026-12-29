/** One of a few answers, as large rows. */
export function Pick<T extends string>(props: {
  name: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <div className="pick" role="radiogroup" aria-labelledby="panel-title">
      {props.options.map(([key, label]) => (
        <label key={key}>
          <input type="radio" name={props.name} checked={props.value === key} onChange={() => props.onChange(key)} />
          {label}
        </label>
      ))}
    </div>
  );
}
