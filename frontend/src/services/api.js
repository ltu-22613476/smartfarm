async function request(path, options) {
	const res = await fetch(`/api${path}`, {
		headers: { "Content-Type": "application/json" },
		...options,
	});

	let body = null;
	try {
		body = await res.json();
	} catch {
		body = null;
	}

	if (!res.ok) {
		throw new Error(body && body.error ? body.error : "Request failed");
	}
	return body;
}

export const api = {
	getCrops: () => request("/crops"),
	getReadings: () => request("/readings"),
	createCrop: (data) =>
		request("/crops", { method: "POST", body: JSON.stringify(data) }),
	updateCrop: (id, data) =>
		request(`/crops/${id}`, { method: "PUT", body: JSON.stringify(data) }),
	deleteCrop: (id) => request(`/crops/${id}`, { method: "DELETE" }),
};
