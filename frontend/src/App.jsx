import { useEffect, useState } from "react";
import { api } from "./services/api.js";
import {
	analyseCrop,
	getLatestReading,
	getAvailableCropNames,
	calculateFarmStatus,
} from "./utils/analysis.js";
import SummaryBar from "./components/SummaryBar.jsx";
import CropCard from "./components/CropCard.jsx";
import CropForm from "./components/CropForm.jsx";
import SensorHistory from "./components/SensorHistory.jsx";
import StatusBanner from "./components/StatusBanner.jsx";

function nowTime() {
	return new Date().toLocaleTimeString();
}

export default function App() {
	const [crops, setCrops] = useState([]);
	const [readings, setReadings] = useState(null);
	const [lastRefresh, setLastRefresh] = useState("Never");
	const [loading, setLoading] = useState(true);
	const [cropsError, setCropsError] = useState("");
	const [banner, setBanner] = useState(null);
	const [panel, setPanel] = useState("dashboard");
	const [selected, setSelected] = useState(null);
	const [formError, setFormError] = useState("");

	useEffect(() => {
		loadAll();
	}, []);

	async function loadAll() {
		setLoading(true);
		setCropsError("");
		setBanner(null);

		let cropList;
		try {
			cropList = await api.getCrops();
		} catch {
			setCropsError("Could not load Crop Cards. Check the backend and try again.");
			setLoading(false);
			return;
		}
		setCrops(cropList);

		try {
			const data = await api.getReadings();
			setReadings(data);
			setLastRefresh(nowTime());
		} catch {
			setReadings(null);
			setLastRefresh("Never");
			setBanner({
				type: "error",
				message:
					"Sensor feed unavailable. Cards show N/A sensor values until a successful refresh.",
			});
		}
		setLoading(false);
	}

	async function refreshSensors() {
		try {
			const data = await api.getReadings();
			setReadings(data);
			setLastRefresh(nowTime());
			setBanner({ type: "success", message: "Sensor data refreshed." });
		} catch {
			setBanner({
				type: "error",
				message: readings
					? "Refresh failed. Showing the last successful sensor data."
					: "Sensor feed still unavailable.",
			});
		}
	}

	async function reloadCrops(successMessage) {
		try {
			const cropList = await api.getCrops();
			setCrops(cropList);
			setPanel("dashboard");
			setSelected(null);
			setFormError("");
			setBanner({ type: "success", message: successMessage });
		} catch {
			setBanner({
				type: "error",
				message: "Saved, but the Crop Card list could not be reloaded.",
			});
		}
	}

	async function handleCreate(data) {
		setFormError("");
		try {
			await api.createCrop(data);
			await reloadCrops(`${data.crop_name} card created.`);
		} catch (err) {
			setFormError(err.message);
		}
	}

	async function handleUpdate(data) {
		setFormError("");
		try {
			await api.updateCrop(selected.id, data);
			await reloadCrops(`${selected.crop_name} card updated.`);
		} catch (err) {
			setFormError(err.message);
		}
	}

	async function handleDelete(crop) {
		try {
			await api.deleteCrop(crop.id);
			await reloadCrops(
				`${crop.crop_name} card deleted. Sensor readings are unchanged.`,
			);
		} catch (err) {
			setBanner({ type: "error", message: err.message });
		}
	}

	const results = crops.map((crop) =>
		analyseCrop(
			crop,
			readings ? getLatestReading(crop.crop_name, readings) : null,
		),
	);
	const farmStatus = calculateFarmStatus(results, readings !== null);
	const availableNames = readings ? getAvailableCropNames(readings, crops) : [];

	if (loading) {
		return (
			<main>
				<h1>SmartFarm Crop Dashboard</h1>
				<p className="banner banner-info">Loading…</p>
			</main>
		);
	}

	if (cropsError) {
		return (
			<main>
				<h1>SmartFarm Crop Dashboard</h1>
				<p className="banner banner-error">{cropsError}</p>
				<button type="button" onClick={loadAll}>
					Retry
				</button>
			</main>
		);
	}

	return (
		<main>
			<SummaryBar
				farmStatus={farmStatus}
				cropCount={crops.length}
				lastRefresh={lastRefresh}
				canAdd={readings !== null && availableNames.length > 0}
				onAdd={() => {
					setFormError("");
					setPanel("create");
				}}
				onRefresh={refreshSensors}
			/>

			<StatusBanner banner={banner} />

			{panel === "create" && (
				<CropForm
					key="create"
					mode="create"
					availableNames={availableNames}
					onSubmit={handleCreate}
					onCancel={() => setPanel("dashboard")}
					submitError={formError}
				/>
			)}

			{panel === "edit" && selected && (
				<CropForm
					key={`edit-${selected.id}`}
					mode="edit"
					initial={selected}
					onSubmit={handleUpdate}
					onCancel={() => {
						setPanel("dashboard");
						setSelected(null);
					}}
					submitError={formError}
				/>
			)}

			{panel === "history" && selected && readings && (
				<SensorHistory
					crop={selected}
					readings={readings}
					onClose={() => {
						setPanel("dashboard");
						setSelected(null);
					}}
				/>
			)}

			{panel === "dashboard" &&
				(crops.length === 0 ? (
					<p className="empty-state">
						No Crop Cards yet. Use “Add Crop Card” to create one.
					</p>
				) : (
					<div className="card-grid">
						{results.map((result) => (
							<CropCard
								key={result.crop.id}
								result={result}
								onEdit={(crop) => {
									setSelected(crop);
									setFormError("");
									setPanel("edit");
								}}
								onDelete={handleDelete}
								onHistory={(crop) => {
									setSelected(crop);
									setPanel("history");
								}}
							/>
						))}
					</div>
				))}
		</main>
	);
}
