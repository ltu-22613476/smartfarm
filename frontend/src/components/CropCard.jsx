import { formatTimestamp } from "../utils/format.js";

export default function CropCard({ result, onEdit, onDelete, onHistory }) {
	const {
		crop,
		latest_reading,
		condition,
		recommended_water,
		alerts,
		action,
		invalid_fields,
	} = result;

	const recommended =
		recommended_water === "N/A" ? "N/A" : `${recommended_water} L`;

	return (
		<article className="card">
			<h2>
				{crop.crop_name} ({crop.location})
			</h2>

			<p className="card-settings">
				Target {crop.target_min} – {crop.target_max}%
				<br />
				Normal water {crop.normal_water} L{crop.notes ? ` · ${crop.notes}` : ""}
			</p>

			{latest_reading ? (
				<>
					<p>Latest: {formatTimestamp(latest_reading.timestamp)}</p>
					<p>
						Moisture: {latest_reading.soil_moisture}% | Temperature:{" "}
						{latest_reading.temperature} C Rainfall: {latest_reading.rainfall} mm |
						Sensor: {latest_reading.sensor_status}
					</p>
				</>
			) : (
				<p>Latest: N/A · Moisture: N/A · Temperature: N/A · Rainfall: N/A</p>
			)}

			<p>
				Condition: <strong>{condition}</strong> · Recommended: {recommended}
			</p>

			{invalid_fields.length > 0 && (
				<p>Invalid field: {invalid_fields.join(", ")}</p>
			)}

			<p>
				Alerts: {alerts.length > 0 ? alerts.join(", ") : "None"}
				<br />
				Action: {action}
			</p>

			<div className="card-actions">
				<button type="button" onClick={() => onEdit(crop)}>
					Edit
				</button>
				<button type="button" onClick={() => onDelete(crop)}>
					Delete
				</button>
				<button
					type="button"
					onClick={() => onHistory(crop)}
					disabled={!latest_reading}
				>
					View Sensor History
				</button>
			</div>
		</article>
	);
}
