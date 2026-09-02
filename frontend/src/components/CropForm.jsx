import { useState } from "react";

const EMPTY = {
	crop_name: "",
	location: "",
	target_min: "",
	target_max: "",
	normal_water: "",
	notes: "",
};

function fromCrop(crop) {
	return {
		crop_name: crop.crop_name,
		location: crop.location,
		target_min: String(crop.target_min),
		target_max: String(crop.target_max),
		normal_water: String(crop.normal_water),
		notes: crop.notes || "",
	};
}

export default function CropForm({
	mode,
	availableNames = [],
	initial,
	onSubmit,
	onCancel,
	submitError,
}) {
	const [form, setForm] = useState(
		mode === "edit" && initial ? fromCrop(initial) : EMPTY,
	);
	const [errors, setErrors] = useState([]);

	function update(field, value) {
		setForm((current) => ({ ...current, [field]: value }));
	}

	function validate() {
		const found = [];
		const location = form.location.trim();
		const min = Number(form.target_min);
		const max = Number(form.target_max);
		const water = Number(form.normal_water);

		if (mode === "create" && !form.crop_name) found.push("Choose a crop name.");
		if (location.length < 1 || location.length > 100) {
			found.push("Location must be 1 to 100 characters.");
		}
		if (form.target_min === "" || Number.isNaN(min) || min < 0 || min > 100) {
			found.push("Target min must be a number from 0 to 100.");
		}
		if (form.target_max === "" || Number.isNaN(max) || max < 0 || max > 100) {
			found.push("Target max must be a number from 0 to 100.");
		}
		if (
			form.target_min !== "" &&
			form.target_max !== "" &&
			!Number.isNaN(min) &&
			!Number.isNaN(max) &&
			min >= max
		) {
			found.push("Target min must be less than target max.");
		}
		if (
			form.normal_water === "" ||
			Number.isNaN(water) ||
			water <= 0 ||
			water > 10000
		) {
			found.push(
				"Normal water must be a number greater than 0 and at most 10000.",
			);
		}
		if (form.notes.length > 500)
			found.push("Notes must be 500 characters or fewer.");
		return found;
	}

	function handleSubmit(event) {
		event.preventDefault();
		const found = validate();
		setErrors(found);
		if (found.length > 0) return;

		onSubmit({
			crop_name: form.crop_name,
			location: form.location.trim(),
			target_min: Number(form.target_min),
			target_max: Number(form.target_max),
			normal_water: Number(form.normal_water),
			notes: form.notes,
		});
	}

	return (
		<form className="crop-form" onSubmit={handleSubmit}>
			<h2>{mode === "create" ? "Add Crop Card" : `Edit ${form.crop_name}`}</h2>

			<label>
				Crop name
				{mode === "create" ? (
					<select
						value={form.crop_name}
						onChange={(e) => update("crop_name", e.target.value)}
					>
						<option value="">Select a crop…</option>
						{availableNames.map((name) => (
							<option key={name} value={name}>
								{name}
							</option>
						))}
					</select>
				) : (
					<input value={form.crop_name} readOnly />
				)}
			</label>

			<label>
				Location
				<input
					value={form.location}
					maxLength={100}
					onChange={(e) => update("location", e.target.value)}
				/>
			</label>

			<label>
				Target min (%)
				<input
					type="number"
					value={form.target_min}
					onChange={(e) => update("target_min", e.target.value)}
				/>
			</label>

			<label>
				Target max (%)
				<input
					type="number"
					value={form.target_max}
					onChange={(e) => update("target_max", e.target.value)}
				/>
			</label>

			<label>
				Normal water (L)
				<input
					type="number"
					value={form.normal_water}
					onChange={(e) => update("normal_water", e.target.value)}
				/>
			</label>

			<label>
				Notes
				<textarea
					value={form.notes}
					maxLength={500}
					onChange={(e) => update("notes", e.target.value)}
				/>
			</label>

			{errors.length > 0 && (
				<ul className="form-errors">
					{errors.map((message) => (
						<li key={message}>{message}</li>
					))}
				</ul>
			)}
			{submitError && <p className="form-errors">{submitError}</p>}

			<div className="form-actions">
				<button type="submit">{mode === "create" ? "Create" : "Save"}</button>
				<button type="button" onClick={onCancel}>
					Cancel
				</button>
			</div>
		</form>
	);
}
