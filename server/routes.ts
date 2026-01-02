import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertPatientSchema } from "@shared/schema";
import { syncPatientToSheet, deletePatientFromSheet, syncAllPatientsToSheet } from "./google-sheets";
import { sendTelegramNotification, startDailySummaryScheduler, sendDailySummary } from "./telegram";
import { createGitHubRepo, getGitHubUser } from "./github";
import path from "path";
import fs from "fs";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Serve offline app
  app.get("/offline", (req, res) => {
    const offlinePath = path.join(process.cwd(), "offline-app", "index.html");
    if (fs.existsSync(offlinePath)) {
      res.sendFile(offlinePath);
    } else {
      res.status(404).send("Offline app not found");
    }
  });
  
  // Health check endpoint for external deployments
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Get all patients
  app.get("/api/patients", async (req, res) => {
    try {
      const patients = await storage.getAllPatients();
      res.json(patients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch patients" });
    }
  });

  // Get single patient
  app.get("/api/patients/:id", async (req, res) => {
    try {
      const patient = await storage.getPatient(req.params.id);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      res.json(patient);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch patient" });
    }
  });

  // Create patient
  app.post("/api/patients", async (req, res) => {
    try {
      const validatedData = insertPatientSchema.parse(req.body);
      const patient = await storage.createPatient(validatedData);
      
      // Sync to Google Sheets and send Telegram notification (non-blocking)
      syncPatientToSheet(patient).catch(err => console.error('Google Sheets sync error:', err));
      sendTelegramNotification(patient, 'created').catch(err => console.error('Telegram error:', err));
      
      res.status(201).json(patient);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(500).json({ error: "Failed to create patient" });
      }
    }
  });

  // Update patient
  app.patch("/api/patients/:id", async (req, res) => {
    try {
      const patient = await storage.updatePatient(req.params.id, req.body);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      
      // Sync to Google Sheets and send Telegram notification (non-blocking)
      syncPatientToSheet(patient).catch(err => console.error('Google Sheets sync error:', err));
      sendTelegramNotification(patient, 'updated').catch(err => console.error('Telegram error:', err));
      
      res.json(patient);
    } catch (error) {
      res.status(500).json({ error: "Failed to update patient" });
    }
  });

  // Delete patient
  app.delete("/api/patients/:id", async (req, res) => {
    try {
      const patient = await storage.getPatient(req.params.id);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      
      const deleted = await storage.deletePatient(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Patient not found" });
      }
      
      // Delete from Google Sheets and send Telegram notification (non-blocking)
      deletePatientFromSheet(patient.id).catch(err => console.error('Google Sheets delete error:', err));
      sendTelegramNotification(patient, 'deleted').catch(err => console.error('Telegram error:', err));
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete patient" });
    }
  });

  // Sync all patients to Google Sheets
  app.post("/api/sync-to-sheets", async (req, res) => {
    try {
      const patients = await storage.getAllPatients();
      await syncAllPatientsToSheet(patients);
      res.json({ success: true, message: `Synced ${patients.length} patients to Google Sheets` });
    } catch (error) {
      console.error('Sync to sheets error:', error);
      res.status(500).json({ error: "Failed to sync to Google Sheets" });
    }
  });

  // Get today's summary
  app.get("/api/today-summary", async (req, res) => {
    try {
      const summary = await storage.getTodaysPatientsSummary();
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: "Failed to get today's summary" });
    }
  });

  // Manual trigger for daily summary (for testing)
  app.post("/api/send-daily-summary", async (req, res) => {
    try {
      const { count, totalAmount } = await storage.getTodaysPatientsSummary();
      await sendDailySummary(count, totalAmount);
      res.json({ success: true, count, totalAmount });
    } catch (error) {
      console.error('Manual daily summary error:', error);
      res.status(500).json({ error: "Failed to send daily summary" });
    }
  });

  // Get GitHub user info
  app.get("/api/github/user", async (req, res) => {
    try {
      const user = await getGitHubUser();
      res.json(user);
    } catch (error) {
      console.error('GitHub user error:', error);
      res.status(500).json({ error: "Failed to get GitHub user" });
    }
  });

  // Create GitHub repository
  app.post("/api/github/create-repo", async (req, res) => {
    try {
      const { name, isPrivate } = req.body;
      const result = await createGitHubRepo(name || 'alsayer-patient-management', isPrivate !== false);
      res.json(result);
    } catch (error: any) {
      console.error('GitHub create repo error:', error);
      res.status(500).json({ error: error.message || "Failed to create GitHub repository" });
    }
  });

  // Start daily summary scheduler
  startDailySummaryScheduler(() => storage.getTodaysPatientsSummary());

  return httpServer;
}
