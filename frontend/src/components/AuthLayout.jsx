import { Link } from 'react-router-dom';

const AuthLayout = ({
    children,
    title,
    subtitle,
    eyebrow,
    image,
    imageAlt,
    visualBadge,
    visualTitle,
    visualSubtitle,
    reverse = false,
    contentClassName = '',
}) => (
    <main className={`aura-auth-v2 ${reverse ? 'aura-auth-v2-reverse' : ''}`}>
        <section className="aura-auth-v2-form">
            <div className={`aura-auth-v2-content ${contentClassName}`}>
                <Link to="/" className="aura-auth-v2-brand" aria-label="Aura Lips - Trang chủ">
                    <span className="aura-auth-v2-brand-mark"><i className="bi bi-heart-fill" /></span>
                    <span>Aura <strong>Lips</strong></span>
                </Link>

                <header className="aura-auth-v2-heading">
                    {eyebrow && <span className="aura-auth-v2-eyebrow">{eyebrow}</span>}
                    <h1>{title}</h1>
                    {subtitle && <p>{subtitle}</p>}
                </header>

                <div className="aura-auth-v2-fields">{children}</div>
            </div>
        </section>

        {image && (
            <aside className="aura-auth-v2-visual">
                <img src={image} alt={imageAlt} />
                <div className="aura-auth-v2-visual-wash" />
                <div className="aura-auth-v2-visual-copy">
                    {visualBadge && <span className="aura-auth-v2-badge">{visualBadge}</span>}
                    {visualTitle && <h2>{visualTitle}</h2>}
                    {visualSubtitle && <p>{visualSubtitle}</p>}
                </div>
            </aside>
        )}
    </main>
);

export default AuthLayout;
