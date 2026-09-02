export default function SummaryBar({
	farmStatus,
	cropCount,
	lastRefresh,
	canAdd,
	onAdd,
	onRefresh,
}) {
	return (
		<header className="summary">
			<div className="summary-row">
				<h1>SmartFarm Crop Dashboard</h1>
				<span>Last sensor refresh: {lastRefresh}</span>
			</div>
			<div className="summary-row">
				<span>
					Overall Status: <strong>{farmStatus}</strong>
				</span>
				<span>Crop cards: {cropCount}</span>
			</div>
			<div className="summary-actions">
				<button type="button" onClick={onAdd} disabled={!canAdd}>
					Add Crop Card
				</button>
				<button type="button" onClick={onRefresh}>
					Refresh Sensor Data
				</button>
			</div>
		</header>
	);
}
