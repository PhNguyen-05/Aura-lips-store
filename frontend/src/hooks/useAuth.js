import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setAuthenticated, updateUser as updateUserAction, logout as logoutAction } from '../store/authSlice';

export const useAuth = () => {
    const dispatch = useDispatch();
    const user = useSelector((state) => state.auth.user);
    const status = useSelector((state) => state.auth.status);

    const login = useCallback(
        (userData) => dispatch(setAuthenticated(userData)),
        [dispatch]
    );

    const logout = useCallback(() => dispatch(logoutAction()), [dispatch]);

    const updateUser = useCallback(
        (data) => dispatch(updateUserAction(data)),
        [dispatch]
    );

    return {
        user,
        isChecking: status === 'checking',
        login,
        logout,
        updateUser,
        isAdmin: user?.role === 'admin',
        isLoggedIn: Boolean(user),
    };
};
