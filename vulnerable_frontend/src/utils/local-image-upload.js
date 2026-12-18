import { uploadImage } from "../api/api";

export const localImageUpload = async ({ file, onSuccess, onError }) => {
  try {
    const result = await uploadImage(file);
    onSuccess(result, file);
  } catch (error) {
    onError(error);
  }
};
