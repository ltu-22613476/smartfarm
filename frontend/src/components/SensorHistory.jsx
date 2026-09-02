import { analyseCrop } from "../utils/analysis.js";
import { formatTimestamp } from "../utils/format.js";

export default function SensorHistory({ crop, readings, onClose }) {
	const rows = readings
		.filter((r) => r.crop_name === crop.crop_name)
		.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

	return (
		<section className="history">
			<div className="summary-row">
				<h2>Sensor History ({crop.crop_name})</h2>
				<button type="button" onClick={onClose}>
					Back to dashboard
				</button>
			</div>

			{rows.length === 0 ? (
				<p>No readings for this crop.</p>
			) : (
				<table className="history-table">
					<thead>
						<tr>
							<th>Timestamp</th>
							<th>Moisture</th>
							<th>Temperature</th>
							<th>Rainfall</th>
							<th>Sensor</th>
							<th>Condition</th>
							<th>Recommended</th>
							<th>Action</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((reading) => {
							const result = analyseCrop(crop, reading);
							const condition =
								result.invalid_fields.length > 0
									? `${result.condition} (${result.invalid_fields.join(", ")})`
									: result.condition;
							const recommended =
								result.recommended_water === "N/A"
									? "N/A"
									: `${result.recommended_water} L`;
							return (
								<tr key={reading.timestamp}>
									<td>{formatTimestamp(reading.timestamp)}</td>
									<td>{reading.soil_moisture}%</td>
									<td>{reading.temperature} C</td>
									<td>{reading.rainfall} mm</td>
									<td>{reading.sensor_status}</td>
									<td>{condition}</td>
									<td>{recommended}</td>
									<td>{result.action}</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			)}
		</section>
	);
}
