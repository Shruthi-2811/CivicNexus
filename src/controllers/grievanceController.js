
import { randomUUID } from 'crypto';

// Escape special characters in search text
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Submit a new grievance
export async function createGrievance(req, res) {
  try {
    const db = req.app.locals.db;
    const user = req.user;

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.',
      });
    }

    if (!user || !user.id) {
      return res.status(401).json({
        message: 'Please login before submitting a grievance.',
      });
    }

    // Receive exactly the fields sent by ReportGrievance.tsx
    const {
      title,
      description,
      category,
      suggested_category,
      priority_suggestion,
      village,
      ward,
      location,
      latitude,
      longitude,
      image_url,
      is_anonymous,
    } = req.body;

    // Validate required fields
    if (
      typeof title !== 'string' ||
      title.trim().length < 5 ||
      title.trim().length > 150
    ) {
      return res.status(400).json({
        message: 'Please enter a valid grievance title.',
      });
    }

    if (
      typeof description !== 'string' ||
      description.trim().length < 10 ||
      description.trim().length > 5000
    ) {
      return res.status(400).json({
        message: 'Please enter a valid grievance description.',
      });
    }

    if (!category || typeof category !== 'string') {
      return res.status(400).json({
        message: 'Please select a grievance category.',
      });
    }

    if (!village || typeof village !== 'string' || village.trim().length < 2) {
      return res.status(400).json({
        message: 'Please provide a valid village name.',
      });
    }

    if (!location || typeof location !== 'string' || location.trim().length < 3) {
      return res.status(400).json({
        message: 'Please provide a location or landmark.',
      });
    }

    // Validate optional coordinates
    const validLatitude =
      latitude === null ||
      latitude === undefined ||
      (typeof latitude === 'number' &&
        Number.isFinite(latitude) &&
        latitude >= -90 &&
        latitude <= 90);

    const validLongitude =
      longitude === null ||
      longitude === undefined ||
      (typeof longitude === 'number' &&
        Number.isFinite(longitude) &&
        longitude >= -180 &&
        longitude <= 180);

    if (!validLatitude || !validLongitude) {
      return res.status(400).json({
        message: 'Invalid location coordinates.',
      });
    }

    // Validate optional image data URL
    if (image_url !== null && image_url !== undefined) {
      const validImage =
        typeof image_url === 'string' &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image_url);

      if (!validImage || image_url.length > 3 * 1024 * 1024) {
        return res.status(400).json({
          message: 'Invalid image. Please upload a JPG, PNG or WebP image under 2 MB.',
        });
      }
    }

    const now = new Date().toISOString();

    // Generate unique grievance identifiers
    const grievanceId = randomUUID();

    const complaintId =
      `CN-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;

    // Create grievance document
    const grievance = {
      id: grievanceId,
      complaint_id: complaintId,

      // Always use the authenticated user's ID
      citizen_id: user.id,

      title: title.trim(),
      description: description.trim(),
      category,

      suggested_category: suggested_category || null,
      priority_suggestion: priority_suggestion || null,

      village: village.trim(),
      ward: ward?.trim() || null,
      location: location.trim(),

      latitude: latitude ?? null,
      longitude: longitude ?? null,

      image_url: image_url || null,

      is_anonymous: is_anonymous === true,

      assigned_to: null,
      department: null,

      status: 'Submitted',

      official_remarks: null,
      resolution_evidence_url: null,
      resolution_description: null,

      feedback_rating: null,
      feedback_comment: null,

      status_history: [
        {
          status: 'Submitted',
          at: now,
          by: is_anonymous === true
            ? 'Anonymous Citizen'
            : (user.name || 'Citizen'),
        },
      ],

      created_at: now,
      updated_at: now,
    };

    // Save grievance in MongoDB
    await db.collection('grievances').insertOne(grievance);

    // Create notification for the citizen
    // A notification failure should not undo a successful grievance submission.
    try {
      await db.collection('notifications').insertOne({
        id: randomUUID(),
        recipient_id: user.id,
        title: 'Grievance submitted',
        message: `Your complaint "${grievance.title}" has been submitted and is now awaiting Panchayat review.`,
        notification_type: 'grievance_submitted',
        related_item_id: grievance.id,
        is_read: false,
        created_at: now,
      });
    } catch (notificationError) {
      console.error(
        'Grievance notification error:',
        notificationError
      );
    }

    return res.status(201).json({
      message: 'Grievance submitted successfully.',
      grievance,
    });

  } catch (error) {
    console.error('Create grievance error:', error);

    return res.status(500).json({
      message: 'Unable to submit grievance. Please try again.',
    });
  }
}


// Find possible duplicate grievances
export async function findDuplicateGrievances(req, res) {
  try {
    const db = req.app.locals.db;

    if (!db) {
      return res.status(500).json({
        message: 'Database is not available.',
      });
    }

    const { village, title } = req.query;

    if (
      !village ||
      typeof village !== 'string' ||
      !title ||
      typeof title !== 'string'
    ) {
      return res.status(400).json({
        message: 'Village and title are required.',
      });
    }

    const cleanVillage = village.trim();
    const cleanTitle = title.trim();

    if (cleanVillage.length < 2 || cleanTitle.length < 8) {
      return res.status(200).json({
        duplicates: [],
      });
    }

    // Use the first two words to find similar complaint titles
    const searchWords = cleanTitle
      .split(/\s+/)
      .slice(0, 2)
      .join(' ');

    const duplicates = await db.collection('grievances')
      .find({
        village: {
          $regex: `^${escapeRegex(cleanVillage)}$`,
          $options: 'i',
        },

        title: {
          $regex: escapeRegex(searchWords),
          $options: 'i',
        },
      })
      .project({
        _id: 0,
        id: 1,
        complaint_id: 1,
        title: 1,
        created_at: 1,
      })
      .limit(3)
      .toArray();

    return res.status(200).json({
      duplicates,
    });

  } catch (error) {
    console.error('Find duplicate grievances error:', error);

    return res.status(500).json({
      message: 'Unable to check duplicate grievances.',
    });
  }
}
