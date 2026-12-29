import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState, useEffect } from "react";
import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPaths";

import { UserContext } from "./userContext";

const UserProvider = ({ children }) => {
    const client = useQueryClient();

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true); // New state to track loading



    const clearUser = useCallback(() => {
        client.clear();
        setUser(null);
        localStorage.removeItem("token");
    }, [client]);

    useEffect(() => {
        if (user) return;

        const accessToken = localStorage.getItem("token");
        if (!accessToken) {
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        const fetchUser = async () => {
            try {
                const response = await axiosInstance.get(API_PATHS.AUTH.GET_PROFILE, { signal: controller.signal });
                setUser(response.data);
            } catch {
                if (controller.signal.aborted) return;
                clearUser();
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        };

        fetchUser();
        return () => controller.abort();
    }, [user, clearUser]);

    const updateUser = (userData) => {
        setUser(userData);
        localStorage.setItem("token", userData.token); // Save token
        setLoading(false);
    };

    return (
        <UserContext.Provider value={{ user, loading, updateUser, clearUser }}>
            {children}
        </UserContext.Provider>
    );

};

export default UserProvider;

