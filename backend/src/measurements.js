import { z } from 'zod';
import { randomUUID } from 'node:crypto';

export const measurementColumns = {
  weight: 'weight',
  height: 'height',
  chestSize: 'chest_size',
  waistSize: 'waist_size',
  armSize: 'arm_size',
  hipSize: 'hip_size',
  thighSize: 'thigh_size',
  calfSize: 'calf_size',
};

const size = z.number().positive().max(9999.99).nullable().default(null);
export const measurementSchema = z.object({
  weight: size,
  height: size,
  chestSize: size,
  waistSize: size,
  armSize: size,
  hipSize: size,
  thighSize: size,
  calfSize: size,
});

export async function insertMeasurements(connection, studentId, measurements, source = 'legacy') {
  const id = randomUUID();
  const columns = Object.values(measurementColumns);
  const values = Object.keys(measurementColumns).map(field => measurements[field] ?? null);
  // Keep the latest snapshot unambiguous when two measurements are saved within one second.
  await connection.execute(
    'INSERT INTO body_measurements (id,student_id,' + columns.join(',') + ',source,measured_at) VALUES (?,?,' +
    columns.map(() => '?').join(',') + ',?,GREATEST(CURRENT_TIMESTAMP, COALESCE((SELECT DATE_ADD(previous.measured_at, INTERVAL 1 SECOND) FROM (SELECT MAX(measured_at) AS measured_at FROM body_measurements WHERE student_id=?) previous), CURRENT_TIMESTAMP)))',
    [id, studentId, ...values, source, studentId],
  );
  return id;
}
