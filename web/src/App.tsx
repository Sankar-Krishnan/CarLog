import { Route, Routes } from 'react-router'
import AddVehicle from './screens/AddVehicle'
import ComingSoon from './screens/ComingSoon'
import Home from './screens/Home'
import Vehicles from './screens/Vehicles'
import VehiclesProvider from './vehicles/VehiclesProvider'

export default function App() {
  return (
    <VehiclesProvider>
      <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/vehicles" element={<Vehicles />} />
          <Route path="/vehicles/new" element={<AddVehicle />} />
          <Route path="*" element={<ComingSoon />} />
        </Routes>
      </div>
    </VehiclesProvider>
  )
}
