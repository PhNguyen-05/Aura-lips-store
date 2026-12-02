import { createSlice } from '@reduxjs/toolkit';

const authSlice = createSlice({
    name: 'auth',
    initialState: { user: null, status: 'checking' },
    reducers: {
        setAuthenticated: (state, action) => {
            state.user = action.payload;
            state.status = 'authenticated';
        },
        updateUser: (state, action) => {
            state.user = { ...state.user, ...action.payload };
        },
        setAnonymous: (state) => {
            state.user = null;
            state.status = 'anonymous';
        },
        logout: (state) => {
            state.user = null;
            state.status = 'anonymous';
        },
    },
});

export const { setAuthenticated, updateUser, setAnonymous, logout } = authSlice.actions;
export default authSlice.reducer;
