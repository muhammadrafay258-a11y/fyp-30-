function PageHeader({ title, description = null, actions = null, meta = null }) {
  return (
    <header className="aims-page-header">
      <div className="aims-page-header-text">
        <h1 className="aims-page-title">{title}</h1>
        {description && <p className="aims-page-subtitle">{description}</p>}
        {meta && <div className="aims-page-meta">{meta}</div>}
      </div>
      {actions && <div className="aims-page-actions">{actions}</div>}
    </header>
  );
}

export default PageHeader;
