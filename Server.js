const express = require('express');
const multer = require('multer');
const cors = require('cors');
const helmet = require('helmet');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(helmet());
app.use(express.json());

// ─── Storage Setup ────────────────────────────────────────────────────────────
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${uuidv4()}-${file.originalname}`),
});
const upload = multer({ storage });

// ─── In-Memory Database (replace with real DB later) ─────────────────────────
const students = {};  // { studentId: { name, faceImagePath, registered } }
const votes = {};     // { studentId: candidateId }

// ─── Candidates Data ──────────────────────────────────────────────────────────
const candidates = [
  { id: '1', name: 'Alexandra Chen', position: 'Student President', party: 'Progress Party' },
  { id: '2', name: 'Marcus Johnson', position: 'Student President', party: 'Unity Alliance' },
  { id: '3', name: 'Priya Sharma',   position: 'Student President', party: 'Student First'  },
];

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get('/', (req, res) => {
  res.json({ message: '🗳️ Voting Backend is running!', status: 'OK' });
});

// 1. Register Student
app.post('/api/register', upload.single('face_image'), (req, res) => {
  try {
    const { student_id } = req.body;

    if (!student_id) {
      return res.status(400).json({ message: 'Student ID is required.' });
    }

    if (students[student_id]) {
      return res.status(400).json({ message: 'Student already registered.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Face image is required.' });
    }

    // Save student
    students[student_id] = {
      studentId: student_id,
      faceImagePath: req.file.path,
      registeredAt: new Date().toISOString(),
    };

    console.log(`✅ Student registered: ${student_id}`);
    res.status(201).json({
      message: 'Registration successful! ✅',
      student_id,
    });

  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error. Please try again.' });
  }
});

// 2. Verify Face
app.post('/api/verify', upload.single('face_image'), (req, res) => {
  try {
    const { student_id } = req.body;

    if (!student_id) {
      return res.status(400).json({ message: 'Student ID is required.' });
    }

    // Check if student is registered
    if (!students[student_id]) {
      return res.status(404).json({
        verified: false,
        message: 'Student not registered. Please register first.',
      });
    }

    // Check if already voted
    if (votes[student_id]) {
      return res.status(400).json({
        verified: false,
        message: 'You have already voted!',
      });
    }

    // In real app: compare face images using face recognition API
    // For now: if student exists → verified
    console.log(`✅ Face verified: ${student_id}`);
    res.json({
      verified: true,
      message: 'Identity verified successfully! ✅',
    });

  } catch (error) {
    console.error('Verify error:', error);
    res.status(500).json({ verified: false, message: 'Server error.' });
  }
});

// 3. Get Candidates
app.get('/api/candidates', (req, res) => {
  try {
    res.json({ candidates });
  } catch (error) {
    res.status(500).json({ message: 'Server error.' });
  }
});

// 4. Submit Vote
app.post('/api/vote', (req, res) => {
  try {
    const { student_id, candidate_id } = req.body;

    if (!student_id || !candidate_id) {
      return res.status(400).json({ message: 'Student ID and Candidate ID required.' });
    }

    // Check registered
    if (!students[student_id]) {
      return res.status(404).json({ message: 'Student not registered.' });
    }

    // Check already voted
    if (votes[student_id]) {
      return res.status(400).json({ message: 'You have already voted!' });
    }

    // Check valid candidate
    const candidate = candidates.find(c => c.id === candidate_id);
    if (!candidate) {
      return res.status(400).json({ message: 'Invalid candidate.' });
    }

    // Save vote
    votes[student_id] = candidate_id;

    console.log(`🗳️ Vote submitted: ${student_id} → ${candidate.name}`);
    res.json({
      message: `Vote submitted successfully for ${candidate.name}! 🎉`,
    });

  } catch (error) {
    console.error('Vote error:', error);
    res.status(500).json({ message: 'Server error.' });
  }
});

// 5. Get Results (bonus!)
app.get('/api/results', (req, res) => {
  try {
    const results = candidates.map(c => ({
      ...c,
      votes: Object.values(votes).filter(v => v === c.id).length,
    }));
    const totalVotes = Object.keys(votes).length;
    res.json({ results, totalVotes });
  } catch (error) {
    res.status(500).json({ message: 'Server error.' });
  }
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}`);
});