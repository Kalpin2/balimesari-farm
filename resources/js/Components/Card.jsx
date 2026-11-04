export default function Card({ children, className = '', ...rest }) {
    return (
        <div {...rest} className={`ui-card ${className}`.trim()}>
            {children}
        </div>
    );
}
