export default function StatusBanner({ banner }) {
	if (!banner) return null;
	return <p className={`banner banner-${banner.type}`}>{banner.message}</p>;
}
