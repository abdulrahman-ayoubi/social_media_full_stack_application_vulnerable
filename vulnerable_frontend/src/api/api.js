const API_BASE_URL = process.env.REACT_APP_API_URL || "";

async function readResponse(response) {
  const contentType = response.headers.get("content-type");
  let data = null;

  if (contentType && contentType.includes("application/json")) {
    data = await response.json();
  } else if (response.status !== 204) {
    data = await response.text();
  }

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export async function uploadImage(file) {
  const formData = new FormData();
  formData.append("image", file, file.name || "image");

  const response = await fetch(`${API_BASE_URL}/api/uploads/images`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  return readResponse(response);
}

export async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  return readResponse(response);
}

export const api = {
  get(endpoint) {
    return apiRequest(endpoint, { method: "GET" });
  },
  post(endpoint, body) {
    return apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify(body || {}),
    });
  },
  put(endpoint, body) {
    return apiRequest(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  patch(endpoint, body) {
    return apiRequest(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },
  delete(endpoint) {
    return apiRequest(endpoint, { method: "DELETE" });
  },
};
