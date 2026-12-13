export default function DashboardCard({
  title,
  subtitle,
  action,
  className = '',
  children,
}) {
  return (
    <section className={`agri-card ${className}`}>
      {(title || action) && (
        <div className="agri-card-header">
          <div>
            {title && <h3 className="agri-card-title">{title}</h3>}
            {subtitle && <p className="agri-card-subtitle">{subtitle}</p>}
          </div>
          {action && <div className="agri-card-action">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

