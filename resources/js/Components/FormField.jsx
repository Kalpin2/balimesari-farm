import Icon from './Icon';

/*
 * Satu field form: label + kontrol + petunjuk + pesan galat.
 * Galat tidak pernah ditandai warna saja: selalu ada teks + ikon (role="alert").
 * as: 'input' | 'select' | 'textarea'. Untuk select, kirim <option> sebagai children.
 */
export default function FormField({
    id,
    label,
    as = 'input',
    type = 'text',
    name,
    value,
    onChange,
    placeholder,
    hint,
    error,
    disabled = false,
    required = false,
    children,
    ...rest
}) {
    const Control = as;
    // id opsional: tanpa id pakai name supaya label/petunjuk tetap tersambung
    // dan id bantuan tidak bertabrakan antar-field (dulu jadi "undefined-hint").
    const fieldId = id || name || undefined;
    const hintId = hint && fieldId ? `${fieldId}-hint` : undefined;
    const errorId = error && fieldId ? `${fieldId}-error` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

    return (
        <div className={`ui-field${error ? ' ui-field--error' : ''}`}>
            <label className="ui-field__label" htmlFor={fieldId}>
                {label}
                {required ? <span aria-hidden="true"> *</span> : null}
            </label>

            <Control
                id={fieldId}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                disabled={disabled}
                required={required}
                type={as === 'input' ? type : undefined}
                className="ui-field__control"
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                {...rest}
            >
                {children}
            </Control>

            {hint ? (
                <p className="ui-field__hint" id={hintId}>
                    {hint}
                </p>
            ) : null}

            {error ? (
                <p className="ui-field__error" id={errorId} role="alert">
                    <Icon name="alert" size={16} />
                    {error}
                </p>
            ) : null}
        </div>
    );
}