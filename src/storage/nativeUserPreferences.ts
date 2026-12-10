import AsyncStorage from "@react-native-async-storage/async-storage";

import { createUserPreferencesRepository } from "@/storage/userPreferences";

export const userPreferencesRepository = createUserPreferencesRepository(AsyncStorage);
