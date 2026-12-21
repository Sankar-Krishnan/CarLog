import { Route, Routes } from 'react-router'
import Add from './screens/Add'
import AddVehicle from './screens/AddVehicle'
import Capture from './screens/Capture'
import ComingSoon from './screens/ComingSoon'
import FillForm from './screens/FillForm'
import Home from './screens/Home'
import Mileage from './screens/Mileage'
import ReadingForm from './screens/ReadingForm'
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
          <Route path="/add" element={<Add />} />
          <Route path="/mileage" element={<Mileage />} />
          <Route path="/fill/capture" element={<Capture />} />
          <Route path="/fill/new" element={<FillForm />} />
          <Route path="/fill/:id" element={<FillForm />} />
          <Route path="/odometer/:id" element={<ReadingForm />} />
          <Route path="*" element={<ComingSoon />} />
        </Routes>
      </div>
    </VehiclesProvider>
  )
}
