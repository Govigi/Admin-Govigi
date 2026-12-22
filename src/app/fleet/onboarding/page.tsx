"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { FleetUrl } from "@/src/libs/utils/API/endpoints";
import { CheckCircleIcon, XCircleIcon, EyeIcon, UserIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";

interface Rider {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  emergencyContact?: string;
  city?: string;
  vehicleType: string;
  vehicleNumber?: string;
  licenseNumber?: string;
  onboardingStatus: "DRAFT" | "DOCUMENTS_SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
  rejectionReason?: string;
  updatedAt: string;
}

interface RiderDocument {
  _id: string;
  riderId: string;
  documentType: string;
  documentUrl: string;
  documentNumber?: string;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  rejectionNote?: string;
}

export default function FleetOnboardingPage() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("UNDER_REVIEW");
  
  const [selectedRider, setSelectedRider] = useState<Rider | null>(null);
  const [documents, setDocuments] = useState<RiderDocument[]>([]);
  const [fetchingDocs, setFetchingDocs] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [rejectionNoteMap, setRejectionNoteMap] = useState<{ [key: string]: string }>({});
  const [applicationRejectionNote, setApplicationRejectionNote] = useState("");

  const fetchRiders = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("admin_token");
      const res = await axios.get(FleetUrl.getPendingRiders, {
        params: { status: activeTab === "ALL" ? "" : activeTab },
        headers: { Authorization: `Bearer ${token}` }
      });
      setRiders(res.data.riders || []);
    } catch (err) {
      console.error("Failed to fetch pending riders", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRiders();
  }, [activeTab]);

  const handleOpenReview = async (rider: Rider) => {
    setSelectedRider(rider);
    setApplicationRejectionNote(rider.rejectionReason || "");
    setFetchingDocs(true);
    try {
      const token = localStorage.getItem("admin_token");
      const res = await axios.get(FleetUrl.getRiderDetails(rider._id), {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDocuments(res.data.documents || []);
    } catch (err) {
      console.error("Failed to fetch rider details", err);
    } finally {
      setFetchingDocs(false);
    }
  };

  const handleVerifyDocument = async (docId: string, status: "VERIFIED" | "REJECTED") => {
    try {
      const token = localStorage.getItem("admin_token");
      const note = rejectionNoteMap[docId] || "";
      await axios.patch(
        FleetUrl.verifyDocument(docId),
        { verificationStatus: status, rejectionNote: note },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (selectedRider) handleOpenReview(selectedRider);
    } catch (err) {
      alert("Failed to update document status");
    }
  };

  const handleUpdateRiderStatus = async (status: "APPROVED" | "REJECTED") => {
    if (!selectedRider) return;
    try {
      const token = localStorage.getItem("admin_token");
      await axios.patch(
        FleetUrl.updateRiderStatus(selectedRider._id),
        { onboardingStatus: status, rejectionReason: applicationRejectionNote },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSelectedRider(null);
      fetchRiders();
    } catch (err) {
      alert("Failed to update rider status");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <ShieldCheckIcon className="w-7 h-7 text-indigo-600" />
              Rider Verification Desk
            </h1>
            <p className="text-sm text-gray-500 mt-1">Review KYC document submissions and approve delivery partner accounts</p>
          </div>
        </div>

        {/* Tab Filters */}
        <div className="flex gap-2 border-b border-gray-200 mb-6">
          {[
            { id: "UNDER_REVIEW", label: "Under Review" },
            { id: "DRAFT", label: "Draft Applications" },
            { id: "APPROVED", label: "Approved Partners" },
            { id: "REJECTED", label: "Rejected Applications" },
            { id: "ALL", label: "All Applicants" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? "border-indigo-600 text-indigo-600 font-semibold"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Riders List */}
        {loading ? (
          <div className="text-center py-16 text-gray-500">Loading pending applications...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {riders.map((rider) => (
              <div key={rider._id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">{rider.name}</h3>
                      <p className="text-sm text-gray-500">{rider.phone}</p>
                    </div>
                    <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${
                      rider.onboardingStatus === "APPROVED" ? "bg-green-100 text-green-800" :
                      rider.onboardingStatus === "REJECTED" ? "bg-red-100 text-red-800" :
                      "bg-amber-100 text-amber-800"
                    }`}>
                      {rider.onboardingStatus}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-100 mb-4">
                    <p><strong>City:</strong> {rider.city || "Not provided"}</p>
                    <p><strong>Vehicle:</strong> {rider.vehicleType} ({rider.vehicleNumber || "N/A"})</p>
                    <p><strong>License:</strong> {rider.licenseNumber || "N/A"}</p>
                  </div>
                </div>

                <button
                  onClick={() => handleOpenReview(rider)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors"
                >
                  <EyeIcon className="w-4 h-4" />
                  <span>Review KYC & Verify</span>
                </button>
              </div>
            ))}

            {riders.length === 0 && (
              <div className="col-span-full text-center py-16 text-gray-500 bg-white border border-gray-200 rounded-xl">
                No rider applications found for this filter.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedRider && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">KYC Audit Desk: {selectedRider.name}</h2>
                <p className="text-sm text-gray-500">Phone: {selectedRider.phone} • City: {selectedRider.city || "N/A"}</p>
              </div>
              <button onClick={() => setSelectedRider(null)} className="text-gray-400 hover:text-gray-600 font-bold text-xl">✕</button>
            </div>

            {fetchingDocs ? (
              <div className="text-center py-10">Fetching submitted documents...</div>
            ) : (
              <div className="space-y-6">
                {/* Submitted Documents Grid */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Uploaded Verification Documents</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {documents.map((doc) => (
                      <div key={doc._id} className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-bold text-sm text-gray-800">{doc.documentType.replace("_", " ")}</span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                            doc.verificationStatus === "VERIFIED" ? "bg-green-100 text-green-800" :
                            doc.verificationStatus === "REJECTED" ? "bg-red-100 text-red-800" :
                            "bg-yellow-100 text-yellow-800"
                          }`}>
                            {doc.verificationStatus}
                          </span>
                        </div>

                        <div className="relative group cursor-pointer mb-3" onClick={() => setPreviewImageUrl(doc.documentUrl)}>
                          <img src={doc.documentUrl} alt={doc.documentType} className="h-40 w-full object-cover rounded-lg border border-gray-300" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center text-white text-xs font-semibold">
                            Click to View Fullsize
                          </div>
                        </div>

                        {doc.verificationStatus !== "VERIFIED" && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              placeholder="Rejection note (if rejecting)..."
                              value={rejectionNoteMap[doc._id] || ""}
                              onChange={(e) => setRejectionNoteMap({ ...rejectionNoteMap, [doc._id]: e.target.value })}
                              className="w-full text-xs border border-gray-300 rounded px-2.5 py-1.5 focus:outline-none"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleVerifyDocument(doc._id, "VERIFIED")}
                                className="flex-1 py-1.5 bg-green-600 text-white rounded text-xs font-bold hover:bg-green-700"
                              >
                                Approve Document
                              </button>
                              <button
                                onClick={() => handleVerifyDocument(doc._id, "REJECTED")}
                                className="flex-1 py-1.5 bg-red-600 text-white rounded text-xs font-bold hover:bg-red-700"
                              >
                                Reject Document
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                    {documents.length === 0 && (
                      <div className="col-span-full text-center py-6 text-gray-500 bg-gray-100 rounded-lg">
                        No KYC documents uploaded yet by rider.
                      </div>
                    )}
                  </div>
                </div>

                {/* Application Final Decision */}
                <div className="border-t pt-4">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Overall Application Rejection / Feedback Note</label>
                  <textarea
                    rows={2}
                    placeholder="Enter reason if rejecting application..."
                    value={applicationRejectionNote}
                    onChange={(e) => setApplicationRejectionNote(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />

                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => handleUpdateRiderStatus("REJECTED")}
                      className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors"
                    >
                      Reject Application
                    </button>
                    <button
                      onClick={() => handleUpdateRiderStatus("APPROVED")}
                      className="px-6 py-2.5 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors flex items-center gap-2"
                    >
                      <CheckCircleIcon className="w-5 h-5" />
                      <span>Approve Delivery Partner</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullsize Image Modal */}
      {previewImageUrl && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4" onClick={() => setPreviewImageUrl(null)}>
          <img src={previewImageUrl} alt="Fullsize Preview" className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg shadow-2xl" />
        </div>
      )}
    </div>
  );
}
