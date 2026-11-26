import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import axiosClient, { errorMessage } from './utils/axiosClient';

// Thunks reject with a plain string so Redux state stays serializable.
export const registerUser = createAsyncThunk('auth/register', async (userData, { rejectWithValue }) => {
  try {
    const { data } = await axiosClient.post('/user/register', userData);
    return data.user;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const loginUser = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const { data } = await axiosClient.post('/user/login', credentials);
    return data.user;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const checkAuth = createAsyncThunk('auth/check', async (_, { rejectWithValue }) => {
  try {
    const { data } = await axiosClient.get('/user/check');
    return data.user;
  } catch (error) {
    // 401 just means "not signed in": no error to show
    return rejectWithValue(error.response?.status === 401 ? null : errorMessage(error));
  }
});

export const logoutUser = createAsyncThunk('auth/logout', async (_, { rejectWithValue }) => {
  try {
    await axiosClient.post('/user/logout');
    return null;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

const signedIn = (state, action) => {
  state.loading = false;
  state.isAuthenticated = !!action.payload;
  state.user = action.payload;
};

const signedOut = (state, action) => {
  state.loading = false;
  state.error = action.payload ?? null;
  state.isAuthenticated = false;
  state.user = null;
};

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    isAuthenticated: false,
    // `initialized` covers only the first session check, so a login in progress
    // doesn't replace the whole app with a spinner (which reset the form).
    initialized: false,
    loading: false,
    error: null,
  },
  reducers: {
    clearAuthError: (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    for (const thunk of [registerUser, loginUser]) {
      builder
        .addCase(thunk.pending, (state) => { state.loading = true; state.error = null; })
        .addCase(thunk.fulfilled, signedIn)
        .addCase(thunk.rejected, signedOut);
    }
    builder
      .addCase(checkAuth.fulfilled, (state, action) => { signedIn(state, action); state.initialized = true; })
      .addCase(checkAuth.rejected, (state) => {
        state.initialized = true;
        state.isAuthenticated = false;
        state.user = null;
      })
      .addCase(logoutUser.pending, (state) => { state.loading = true; })
      // Even if the server call fails, the user wanted out: clear local state.
      .addCase(logoutUser.fulfilled, (state) => signedOut(state, { payload: null }))
      .addCase(logoutUser.rejected, (state) => signedOut(state, { payload: null }));
  },
});

export const { clearAuthError } = authSlice.actions;
export default authSlice.reducer;
