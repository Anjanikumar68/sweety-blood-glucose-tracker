import { Router } from 'express';
import {
  assignPatientByEmail,
  getAssignedPatientReports,
  listAssignedPatients,
} from '../controllers/doctor.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRole('doctor'));

router.get('/patients', listAssignedPatients);
router.post('/patients', assignPatientByEmail);
router.get('/patients/:patientId/reports', getAssignedPatientReports);

export default router;
