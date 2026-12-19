import { createContext, useContext } from 'react'

// 'doctor' (everything) or 'reception' (no prescription, medicine, settings or website writes).
// The database enforces this too; the screens just hide what a person cannot do.
export const RoleContext = createContext('doctor')
export const useRole = () => useContext(RoleContext)
