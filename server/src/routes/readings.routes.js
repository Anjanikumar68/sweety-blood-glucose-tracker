import { Router } from 'express';
import {
  createReading,
  deleteReading,
  listReadings,
  updateReading,
} from '../controllers/readings.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listReadings);
router.post('/', createReading);
router.put('/:id', updateReading);
router.delete('/:id', deleteReading);

export default router;
