import { createAsyncThunk } from "@reduxjs/toolkit";
import { api } from "./api";
import { toast } from "react-toastify";
import { toastConstants } from "../utils/constants";

export const loginUser = createAsyncThunk(
  "auth/login",
  async (loginCredentials, { rejectWithValue }) => {
    try {
      const data = await api.post("/api/auth/login", {
        email: loginCredentials.email,
        password: loginCredentials.password,
      });

      toast.success(toastConstants.loginSuccess);
      return data.data.user;
    } catch (error) {
      toast.error(error.message || toastConstants.loginFailed);
      return rejectWithValue(error.message || toastConstants.loginFailed);
    }
  }
);

export const restoreSession = createAsyncThunk(
  "auth/restoreSession",
  async (_, { rejectWithValue }) => {
    try {
      const data = await api.get("/api/auth/me");
      return data.data.user;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const logoutUser = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      await api.post("/api/auth/logout");
      toast.info(toastConstants.logout);
      return true;
    } catch (error) {
      toast.error(error.message || "Logout failed");
      return rejectWithValue(error.message || "Logout failed");
    }
  }
);

export const registerUser = createAsyncThunk(
  "auth/register",
  async ({ firstName, lastName, email, password }, { rejectWithValue }) => {
    try {
      const data = await api.post("/api/auth/register", {
        firstName,
        lastName,
        email,
        password,
      });

      toast.success(toastConstants.signupSuccess);
      return data.data.user;
    } catch (error) {
      toast.error(error.message || toastConstants.signupFailed);
      return rejectWithValue(error.message || toastConstants.signupFailed);
    }
  }
);
