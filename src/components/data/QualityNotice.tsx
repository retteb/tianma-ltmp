export default function QualityNotice({ children }: { children: React.ReactNode }) { return <aside className="quality-notice" role="note"><strong>数据质量说明</strong><p>{children}</p></aside>; }
