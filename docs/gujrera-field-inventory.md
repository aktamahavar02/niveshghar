# GujRERA field inventory

Totals: 294 fields used, 631 filled fields not stored, 89 personal fields excluded.

Generated from a sample of up to 120 saved responses per endpoint in `data/gujrera-raw` (field names and fill rates only, no values). "Fill" is the share of sampled responses where the field has a non-empty value.

- **Used**: read by `packages/api/src/rera/detail-fetch.ts` or the fetch scripts today.
- **Not stored**: returned by GujRERA, dropped today. Candidates to add.
- **Personal**: identifiers and contact details of individuals (PAN, Aadhaar, phone, email, home address, photos, ID-document files). Not to be stored.

## `dashboard/get-all-block-chart-details-by-id/#.json`

9,863 saved responses · 4 fields used · 2 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data[].perc` | 100% |
| `data[].bname` | 100% |

## `form_five/get-formfive-records-till-date/#.json`

9,405 saved responses · 5 fields used · 3 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `[].formFiveYear` | 100% |
| `[].projectRegNo` | 100% |
| `[].projectFinancialYearStatus` | 99% |

## `formone/public/getfrom-one-byformone-id/#.json`

9,358 saved responses · 28 fields used · 219 not stored · 18 personal

| Not stored | Fill |
|---|---|
| `masssge` | 100% |
| `data.formOneStatus` | 100% |
| `data.formOneAList[].excavationStartDate` | 100% |
| `data.formOneAList[].excavationEndDate` | 100% |
| `data.formOneAList[].plinthStartDate` | 100% |
| `data.formOneAList[].plinthEndDate` | 100% |
| `data.formOneAList[].podiumStartDate` | 100% |
| `data.formOneAList[].podiumEndDate` | 100% |
| `data.formOneAList[].stillStartDate` | 100% |
| `data.formOneAList[].stillEndDate` | 100% |
| `data.formOneAList[].slabStartDate` | 100% |
| `data.formOneAList[].slabEndDate` | 100% |
| `data.formOneAList[].internalStartDate` | 100% |
| `data.formOneAList[].internalEndDate` | 100% |
| `data.formOneAList[].sanitaryStartDate` | 100% |
| `data.formOneAList[].sanitaryEndDate` | 100% |
| `data.formOneAList[].staircaseStartDate` | 100% |
| `data.formOneAList[].staircaseEndDate` | 100% |
| `data.formOneAList[].externalStartDate` | 100% |
| `data.formOneAList[].externalEndDate` | 100% |
| `data.formOneAList[].installationStartDate` | 100% |
| `data.formOneAList[].installationEndDate` | 100% |
| `data.formOneAList[].createdOn` | 100% |
| `data.formOneAList[].photoDocList[].formOneAFk` | 100% |
| `data.formOneB.formBId` | 100% |
| `data.formOneB.internalRoadStartActivityDate` | 100% |
| `data.formOneB.waterSupplyStartActivityDate` | 100% |
| `data.formOneB.sewerageStartActivityDate` | 100% |
| `data.formOneB.stormWaterDrainsStartActivityDate` | 100% |
| `data.formOneB.landscapingStartActivityDate` | 100% |
| `data.formOneB.streetLightingStartActivityDate` | 100% |
| `data.formOneB.communityBuildingsStartActivityDate` | 100% |
| `data.formOneB.treatmentAndDisposalStartActivityDate` | 100% |
| `data.formOneB.solidWasteManagementStartActivityDate` | 100% |
| `data.formOneB.waterConservationStartActivityDate` | 100% |
| `data.formOneB.energyManagementStartActivityDate` | 100% |
| `data.formOneB.fireProtectionStartActivityDate` | 100% |
| `data.formOneB.electricalMeterRoomStartActivityDate` | 100% |
| `data.formOneB.fireFightingStartActivityDate` | 100% |
| `data.formOneB.drinkingWaterFacilitiesStartActivityDate` | 100% |
| `data.formOneB.emergencyEvacuationStartActivityDate` | 100% |
| `data.formOneB.useofRenewableEnergyStartActivityDate` | 100% |
| `data.formOneB.securityStartActivityDate` | 100% |
| `data.formOneB.letterBoxStartActivityDate` | 100% |
| `data.formOneB.internalRoadEndActivityDate` | 100% |
| `data.formOneB.waterSupplyEndActivityDate` | 100% |
| `data.formOneB.sewerageEndActivityDate` | 100% |
| `data.formOneB.stormWaterDrainsEndActivityDate` | 100% |
| `data.formOneB.landscapingEndActivityDate` | 100% |
| `data.formOneB.streetLightingEndActivityDate` | 100% |
| `data.formOneB.communityBuildingsEndActivityDate` | 100% |
| `data.formOneB.treatmentAndDisposalEndActivityDate` | 100% |
| `data.formOneB.solidWasteManagementEndActivityDate` | 100% |
| `data.formOneB.waterConservationEndActivityDate` | 100% |
| `data.formOneB.energyManagementEndActivityDate` | 100% |
| `data.formOneB.fireProtectionEndActivityDate` | 100% |
| `data.formOneB.electricalMeterRoomEndActivityDate` | 100% |
| `data.formOneB.fireFightingEndActivityDate` | 100% |
| `data.formOneB.drinkingWaterFacilitiesEndActivityDate` | 100% |
| `data.formOneB.emergencyEvacuationEndActivityDate` | 100% |
| `data.formOneB.useofRenewableEnergyEndActivityDate` | 100% |
| `data.formOneB.securityEndActivityDate` | 100% |
| `data.formOneB.letterBoxEndActivityDate` | 100% |
| `data.formOneB.internalRoadYesNo` | 100% |
| `data.formOneB.waterSupplyYesNo` | 100% |
| `data.formOneB.sewerageYesNo` | 100% |
| `data.formOneB.stormWaterDrainsYesNo` | 100% |
| `data.formOneB.landscapingYesNo` | 100% |
| `data.formOneB.streetLightingYesNo` | 100% |
| `data.formOneB.communityBuildingsYesNo` | 100% |
| `data.formOneB.treatmentAndDisposalYesNo` | 100% |
| `data.formOneB.solidWasteManagementYesNo` | 100% |
| `data.formOneB.waterConservationYesNo` | 100% |
| `data.formOneB.energyManagementYesNo` | 100% |
| `data.formOneB.fireProtectionYesNo` | 100% |
| `data.formOneB.electricalMeterRoomYesNo` | 100% |
| `data.formOneB.fireFightingYesNo` | 100% |
| `data.formOneB.drinkingWaterFacilitiesYesNo` | 100% |
| `data.formOneB.emergencyEvacuationYesNo` | 100% |
| `data.formOneB.useofRenewableEnergyYesNo` | 100% |
| `data.formOneB.securityYesNo` | 100% |
| `data.formOneB.letterBoxYesNo` | 100% |
| `data.formOneB.createdOn` | 100% |
| `data.formOneB.prtType` | 100% |
| `data.formOneB.formBStartDate` | 100% |
| `data.formOneB.formBEndDate` | 100% |
| `data.createdOn` | 100% |
| `data.formType` | 100% |
| `data.processId` | 100% |
| `data.processName` | 100% |
| `data.processType` | 100% |
| `data.architectName` | 100% |
| `data.projectStartDate` | 100% |
| `data.projectEndDate` | 100% |
| `data.formOneAList[].totalNoOfSlabs` | 99% |
| `data.formOneB.energyManagementRemarks` | 98% |
| `data.migF` | 98% |
| `data.formOneB.communityBuildingsRemarks` | 96% |
| `data.progressReport` | 96% |
| `data.formOneB.emergencyEvacuationRemarks` | 95% |
| `data.formOneB.treatmentAndDisposalRemarks` | 93% |
| `data.formOneB.useofRenewableEnergyRemarks` | 93% |
| `data.formOneB.solidWasteManagementRemarks` | 88% |
| `data.formOneB.letterBoxRemarks` | 88% |
| `data.formOneB.fireProtectionRemarks` | 87% |
| `data.formOneB.fireFightingRemarks` | 87% |
| `data.formOneB.drinkingWaterFacilitiesRemarks` | 85% |
| `data.formOneB.securityRemarks` | 85% |
| `data.formOneB.electricalMeterRoomRemarks` | 84% |
| `data.formOneB.waterConservationRemarks` | 81% |
| `data.formOneB.stormWaterDrainsRemarks` | 80% |
| `data.formOneB.waterSupplyRemarks` | 79% |
| `data.formOneB.sewerageRemarks` | 79% |
| `data.formOneB.landscapingRemarks` | 78% |
| `data.formOneB.internalRoadRemarks` | 77% |
| `data.formOneB.streetLightingRemarks` | 76% |
| `data.formOneB.waterSupplyWorkDone` | 73% |
| `data.formOneB.sewerageWorkDone` | 73% |
| `data.formOneB.internalRoadWorkDone` | 68% |
| `data.formOneB.streetLightingWorkDone` | 61% |
| `data.formOneAList[].excavationActStartDate` | 59% |
| `data.formOneAList[].excavationActEndDate` | 59% |
| `data.formOneAList[].plinthActStartDate` | 59% |
| `data.formOneAList[].plinthActEndDate` | 59% |
| `data.formOneAList[].internalActStartDate` | 59% |
| `data.formOneAList[].internalActEndDate` | 59% |
| `data.formOneAList[].externalActStartDate` | 59% |
| `data.formOneAList[].externalActEndDate` | 59% |
| `data.formOneAList[].commonActStartDate` | 59% |
| `data.formOneAList[].commonActEndDate` | 59% |
| `data.formOneAList[].commonStartDate` | 59% |
| `data.formOneAList[].commonEndDate` | 59% |
| `data.formOneAList[].plumbingProposedFlag` | 59% |
| `data.formOneAList[].plasterProposedFlag` | 59% |
| `data.formOneAList[].terraceProposedFlag` | 59% |
| `data.formOneAList[].liftsProposedFlag` | 59% |
| `data.formOneB.compoundWallYesNo` | 59% |
| `data.formOneB.plinthProtectionYesNo` | 59% |
| `data.formOneB.waterTankYesNo` | 59% |
| `data.formOneB.otherRequirementYesNo` | 59% |
| `data.formOneB.stormWaterDrainsWorkDone` | 59% |
| `data.formOneB.bannerId` | 57% |
| `data.formOneB.bannerUid` | 57% |
| `data.formOneAList[].noOfFloors` | 56% |
| `data.formOneB.landscapingWorkDone` | 55% |
| `data.formOneAList[].noOfUnitsBooked` | 52% |
| `data.formOneAList[].noOfCmpltdWorkRccSlabs` | 51% |
| `data.formOneAList[].noOfLifts` | 46% |
| `data.formOneAList[].noOfCmpltdWorkInternal` | 41% |
| `data.formOneAList[].noOfCmpltdWorkStairCases` | 41% |
| `data.formOneAList[].photoDocList[].docid` | 41% |
| `data.formOneAList[].photoDocList[].fhotoUId` | 41% |
| `data.formOneAList[].photoDocList[].latitude` | 41% |
| `data.formOneAList[].photoDocList[].longitude` | 41% |
| `data.submitedOn` | 41% |
| `data.architectId` | 41% |
| `data.caoRegValidTill` | 41% |
| `data.physicalVisitDate` | 41% |
| `data.coaRegNo` | 41% |
| `data.firmName` | 41% |
| `data.formOnePdfId` | 41% |
| `data.formOnePdfUId` | 41% |
| `data.formOneAList[].plasterWorkDone` | 39% |
| `data.formOneAList[].noOfCmpltdWorkStiltFlooring` | 38% |
| `data.remark` | 38% |
| `data.formOneB.waterConservationWorkDone` | 37% |
| `data.formOneAList[].plumbingWorkDone` | 36% |
| `data.formOneB.electricalMeterRoomWorkDone` | 36% |
| `data.formOneAList[].noOfCmpltdWorkSanitaryFittings` | 35% |
| `data.formOneAList[].noOfCmpltdWorkInstallation` | 35% |
| `data.formOneAList[].terraceWorkDone` | 35% |
| `data.formOneB.compoundWallWorkDone` | 34% |
| `data.formOneB.waterTankWorkDone` | 34% |
| `data.formOneB.fireProtectionWorkDone` | 31% |
| `data.formOneB.securityWorkDone` | 30% |
| `data.formOneAList[].externalDetailFlag` | 28% |
| `data.formOneB.fireFightingWorkDone` | 28% |
| `data.formOneB.drinkingWaterFacilitiesWorkDone` | 28% |
| `data.formOneB.plinthProtectionWorkDone` | 28% |
| `data.formOneB.waterTankRemarks` | 28% |
| `data.formOneB.compoundWallRemarks` | 27% |
| `data.formOneB.plinthProtectionRemarks` | 27% |
| `data.formOneB.otherRequirementRemarks` | 27% |
| `data.formOneB.waterConservationWorkDoneFlag` | 24% |
| `data.formOneB.electricalMeterRoomWorkDoneFlag` | 24% |
| `data.formOneB.drinkingWaterFacilitiesWorkDoneFlag` | 22% |
| `data.formOneB.securityWorkDoneFlag` | 22% |
| `data.formOneB.internalRoadWorkDoneFlag` | 21% |
| `data.formOneB.landscapingWorkDoneFlag` | 21% |
| `data.formOneB.fireProtectionWorkDoneFlag` | 21% |
| `data.formOneB.waterSupplyWorkDoneFlag` | 20% |
| `data.formOneAList[].liftsWorkDone` | 19% |
| `data.formOneB.sewerageWorkDoneFlag` | 19% |
| `data.formOneB.fireFightingWorkDoneFlag` | 19% |
| `data.formOneAList[].stiltFloorWorkDoneFlag` | 18% |
| `data.formOneAList[].sanitaryFittingsFlag` | 18% |
| `data.formOneAList[].installationOfAllFlag` | 18% |
| `data.formOneB.streetLightingWorkDoneFlag` | 18% |
| `data.formOneB.solidWasteManagementWorkDone` | 18% |
| `data.formOneB.letterBoxWorkDone` | 18% |
| `data.formOneAList[].staircasesFlag` | 17% |
| `data.formOneB.stormWaterDrainsWorkDoneFlag` | 17% |
| `data.formOneB.otherRequirementWorkDone` | 16% |
| `data.formOneB.communityBuildingsWorkDone` | 14% |
| `data.formOneAList[].internalDetailsWrkDoneFlag` | 13% |
| `data.formOneB.solidWasteManagementWorkDoneFlag` | 13% |
| `data.formOneB.letterBoxWorkDoneFlag` | 13% |
| `data.formOneAList[].excavationWorkRemarks` | 12% |
| `data.formOneAList[].plinthWorkRemarks` | 12% |
| `data.formOneAList[].internalWorkRemarks` | 12% |
| `data.formOneAList[].externalWorkRemarks` | 12% |
| `data.formOneAList[].commonWorkRemarks` | 12% |
| `data.formOneAList[].plasterWorkRemarks` | 12% |
| `data.formOneAList[].plumbingWorkRemarks` | 11% |
| `data.formOneAList[].terraceWorkRemarks` | 11% |
| `data.formOneAList[].liftsWorkRemarks` | 11% |
| `data.formOneAList[].plinthWorkDoneFlag` | 10% |
| `data.formOneB.treatmentAndDisposalWorkDone` | 10% |
| `data.formOneB.useofRenewableEnergyWorkDone` | 10% |

Personal (excluded): `photoName`, `photoExternalId`, `photoExternalUId`, `photoExternalRemarks`, `photoFlooringId`, `photoFlooringUId`, `photoFlooringRemarks`, `photoWallsId`, `photoWallsUId`, `photoWallsRemarks`, `photoTerraceId`, `photoTerraceUId`, `photoTerraceRemarks`, `photoCommonId`, `photoCommonUId`, `photoApprovalsId`, `photoApprovalsUId`, `phoneBlockPhotoStatus`

## `formone/public/getfrom-one-photos-by-name/{id}/{name}`

21,725 saved responses · 2 fields used · 1 not stored · 1 personal

| Not stored | Fill |
|---|---|
| `masssge` | 100% |

Personal (excluded): `photoList`

## `formone/public/getpublicform-one-form-two-id/#.json`

9,377 saved responses · 9 fields used · 3 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `result[].form_two_pdf_id` | 99% |
| `result[].form_one_pdf_id` | 95% |
| `result[].form_three_pdf_id` | 23% |

## `formone/public/project/noc/getnoc-by-proj-proid-type/{id}/{name}`

9,358 saved responses · 13 fields used · 50 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `blocksNocDocList[].fireDocId` | 100% |
| `blocksNocDocList[].fireDocUId` | 100% |
| `blocksNocDocList[].liftDocId` | 100% |
| `blocksNocDocList[].liftDocUId` | 100% |
| `blocksNocDocList[].projectNocIdPk` | 100% |
| `blocksNocDocList[].buPdfDocId` | 100% |
| `blocksNocDocList[].buMapDocId` | 100% |
| `blocksNocDocList[].buMapDocUId` | 100% |
| `blocksNocDocList[].buAppDate` | 100% |
| `blocksNocDocList[].blockotherNOCList[].docBlockNocIdPk` | 100% |
| `blocksNocDocList[].blockotherNOCList[].docId` | 100% |
| `blocksNocDocList[].blockotherNOCList[].nocDocName` | 100% |
| `blocksNocDocList[].blockotherNOCList[].nocOtherDocUId` | 100% |
| `formOneNOCDoc.docidPk` | 100% |
| `formOneNOCDoc.airportDocId` | 100% |
| `formOneNOCDoc.airportDocUId` | 100% |
| `formOneNOCDoc.railwayDocId` | 100% |
| `formOneNOCDoc.railwayDocUId` | 100% |
| `formOneNOCDoc.environmentDocId` | 100% |
| `formOneNOCDoc.environmentDocUId` | 100% |
| `formOneNOCDoc.highTensionLineDocId` | 100% |
| `formOneNOCDoc.highTensionLineDocUId` | 100% |
| `formOneNOCDoc.gasLineDocId` | 100% |
| `formOneNOCDoc.gasLineDocUId` | 100% |
| `formOneNOCDoc.nonAgriculturedocId` | 100% |
| `formOneNOCDoc.nonAgriculturedocUId` | 100% |
| `formOneNOCDoc.highwaydocId` | 100% |
| `formOneNOCDoc.highwaydocUId` | 100% |
| `formOneNOCDoc.metrodocId` | 100% |
| `formOneNOCDoc.metrodocUId` | 100% |
| `formOneNOCDoc.irrigationdepartmentdocId` | 100% |
| `formOneNOCDoc.irrigationdepartmentdocUId` | 100% |
| `formOneNOCDoc.ashantDharodocId` | 100% |
| `formOneNOCDoc.ashantDharodocUId` | 100% |
| `formOneNOCDoc.ongcdocId` | 100% |
| `formOneNOCDoc.ongcdocUId` | 100% |
| `formOneNOCDoc.jaildocId` | 100% |
| `formOneNOCDoc.jaildocUId` | 100% |
| `formOneNOCDoc.coastalRegulationZonedocId` | 100% |
| `formOneNOCDoc.coastalRegulationZonedocUId` | 100% |
| `formOneNOCDoc.asiDocId` | 100% |
| `formOneNOCDoc.asiDocUId` | 100% |
| `formOneNOCDoc.forestDocId` | 100% |
| `formOneNOCDoc.forestDocUId` | 100% |
| `createdOn` | 100% |
| `lastUpdatedOn` | 100% |
| `formOneNOCDoc.otherNOCList[].otherNocIdPk` | 100% |
| `formOneNOCDoc.otherNOCList[].otherNocDocId` | 100% |
| `formOneNOCDoc.otherNOCList[].nocDocName` | 100% |
| `formOneNOCDoc.otherNOCList[].otherNocDocUId` | 100% |

## `formtwo/public/getform-two-by-id/#.json`

9,355 saved responses · 24 fields used · 44 not stored · 1 personal

| Not stored | Fill |
|---|---|
| `formTwoAList[].formType` | 100% |
| `formTwoAList[].createdOn` | 100% |
| `formTwoB.createdOn` | 100% |
| `formTwoAnnexureModel.processId` | 100% |
| `formTwoAnnexureModel.processType` | 100% |
| `formTwoAnnexureModel.createdOn` | 100% |
| `formTwoAnnexureModel.structuralEngName` | 100% |
| `formTwoAnnexureModel.structuralEngLicenseNo` | 100% |
| `formTwoAnnexureModel.physicalVisitDate` | 100% |
| `formTwoStatus` | 100% |
| `formTwoSubmittedOn` | 100% |
| `createdOn` | 100% |
| `processId` | 100% |
| `processName` | 100% |
| `processType` | 100% |
| `validTillDate` | 100% |
| `physicalVisitDateToSite` | 100% |
| `engineerName` | 100% |
| `formTwoPdfId` | 100% |
| `formTwoPdfUId` | 100% |
| `formAnnxPdfId` | 100% |
| `formAnnxPdfUId` | 100% |
| `localAuthorityLicenceNumber` | 100% |
| `licenseNo` | 100% |
| `formTwoB.formType` | 99% |
| `formTwoAnnexureModel.formType` | 99% |
| `formTwoAnnexureModel.formtwoAnnxFk` | 99% |
| `formTwoAnnexureModel.formTwoAnnexureStatus` | 99% |
| `formTwoAnnexureModel.formTwoAnnxSubmittedOn` | 99% |
| `formType` | 99% |
| `engineerId` | 99% |
| `formTwoAnnexureModel.structuralEngineerDocId` | 98% |
| `formTwoAnnexureModel.structuralEngineerDocUId` | 98% |
| `firmName` | 98% |
| `formTwoAnnexureModel.firmName` | 96% |
| `formTwoAnnexureModel.remark` | 91% |
| `progressReport` | 86% |
| `formTwoAList[].workDonePer` | 85% |
| `formTwoB.workDonePer` | 63% |
| `formTwoB.balanceCompletionCost` | 59% |
| `formTwoAList[].balanceCompletionCost` | 52% |
| `formTwoAnnexureModel.structuralEngineerYesNo` | 52% |
| `formTwoAList[].costInncurredFlag` | 43% |
| `formTwoB.costInncurredFlag` | 31% |

Personal (excluded): `structuralEngMobileNo`

## `maplocation/public/getProjectMapView#.json`

183 saved responses · 9 fields used · 6 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `sataus` | 100% |
| `data[].processType` | 100% |
| `data[].districtCode` | 100% |
| `data[].coordinates[].lang` | 100% |
| `data[].promotorName` | 96% |
| `data[].promotorType` | 87% |

## `project_reg/public/alldatabyprojectid/#.json`

9,406 saved responses · 13 fields used · 8 not stored · 2 personal

| Not stored | Fill |
|---|---|
| `data.projectAckNo` | 100% |
| `data.projRegNo` | 100% |
| `data.wfoId` | 100% |
| `data.certificateId` | 100% |
| `data.projRegId` | 100% |
| `data.appSubmissionDate` | 100% |
| `data.extcertificateId` | 11% |
| `data.extcertificateUid` | 11% |

Personal (excluded): `promoterEmailId`, `promoterMobileNo`

## `project_reg/public/bank/get_col_account/#.json`

9,404 saved responses · 18 fields used · 13 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data.districtCode` | 93% |
| `data.stateCode` | 93% |
| `data.stateName` | 93% |
| `data.projectBankName` | 93% |
| `data.passbookId` | 93% |
| `data.passbookUid` | 93% |
| `data.accountType` | 93% |
| `data.closingStr` | 93% |
| `data.openingStr` | 93% |
| `data.openingDate` | 74% |
| `data.openingTm` | 74% |
| `data.pincode` | 53% |
| `data.bankCode` | 42% |

## `project_reg/public/getprev-project-list/#.json`

9,405 saved responses · 14 fields used · 30 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data.gujrera[].projectRegId` | 100% |
| `data.gujrera[].promotorType` | 100% |
| `data.gujrera[].promotorName` | 100% |
| `data.gujrera[].projectStartDate` | 100% |
| `data.gujrera[].projectEndDate` | 100% |
| `data.gujrera[].registrationNo` | 100% |
| `data.gujrera[].wfoId` | 100% |
| `data.gujrera[].lastUpdatedOn` | 100% |
| `data.gujrera[].stateName` | 100% |
| `data.gujrera[].distName` | 100% |
| `data.gujrera[].projectImageUId` | 100% |
| `data.gujrera[].projectBroucherUId` | 100% |
| `data.gujrera[].projectStatrDate` | 100% |
| `data.pervlist[].pervProjectRegId` | 52% |
| `data.pervlist[].projectDescription` | 52% |
| `data.pervlist[].typeOfLand` | 52% |
| `data.pervlist[].stateCode` | 52% |
| `data.pervlist[].stateName` | 52% |
| `data.pervlist[].distCode` | 52% |
| `data.pervlist[].distName` | 52% |
| `data.pervlist[].isCasesPending` | 52% |
| `data.pervlist[].isPaymentPending` | 52% |
| `data.pervlist[].projectAddrPinCode` | 52% |
| `data.pervlist[].projectAppRegId` | 51% |
| `data.gujrera[].projectCost` | 46% |
| `data.pervlist[].completionDocId` | 26% |
| `data.pervlist[].projectCompletionCertid` | 26% |
| `data.pervlist[].projectCompletionCertUId` | 26% |
| `data.pervlist[].projectRegId` | 24% |
| `data.pervlist[].expectedCompletionDate` | 23% |

## `project_reg/public/getproject-details/#.json`

9,406 saved responses · 34 fields used · 70 not stored · 6 personal

| Not stored | Fill |
|---|---|
| `data.dev[].devId` | 100% |
| `data.dev[].internalDev[].internalDevId` | 100% |
| `data.dev[].internalDev[].projectDevelopmentId` | 100% |
| `data.dev[].internalDev[].typeOfInventory` | 100% |
| `data.dev[].internalDev[].noOfInventory` | 100% |
| `data.projectDetail.prjRegId` | 100% |
| `data.projectDetail.completionDate` | 100% |
| `data.projectDetail.projectDesc` | 100% |
| `data.projectDetail.stateCode` | 100% |
| `data.projectDetail.stateName` | 100% |
| `data.projectDetail.distCode` | 100% |
| `data.projectDetail.distName` | 100% |
| `data.projectDetail.subDistName` | 100% |
| `data.projectDetail.totAreaOfLandLayout` | 100% |
| `data.projectDetail.totCarpetAreaForProjectUnderReg` | 100% |
| `data.dev[].externalDev.extDevId` | 98% |
| `data.dev[].externalDev.roadSysetmDevBy` | 98% |
| `data.dev[].externalDev.waterSupplyBy` | 98% |
| `data.dev[].externalDev.sewegeAndDrainageSystemDevBy` | 98% |
| `data.dev[].externalDev.electricityAndTrasfomerSupply` | 98% |
| `data.dev[].externalDev.solidWasteSupplyBy` | 98% |
| `data.projectDetail.totLandAreaForProjectUnderReg` | 98% |
| `data.acrchlist[].architectId` | 93% |
| `data.projectDetail.projectAddress2` | 91% |
| `data.englist[].engineerId` | 90% |
| `data.acrchlist[].noOfKeyProjectCompleted` | 90% |
| `data.englist[].noOfKeyProjectsCompleted` | 85% |
| `data.projectDetail.coveredParkingArea` | 74% |
| `data.dev[].prjRegId` | 68% |
| `data.englist[].projectRegId` | 64% |
| `data.dev[].externalDev.developmentId` | 64% |
| `data.acrchlist[].projectRegId` | 64% |
| `data.projectDetail.moje` | 61% |
| `data.dev[].internalDev[].prjRegId` | 60% |
| `data.dev[].internalDev[].areaOfExclusive` | 55% |
| `data.projectDetail.openParkingArea` | 54% |
| `data.projectDetail.revenueSurveyNo` | 53% |
| `data.projectDetail.citySurveyNo` | 53% |
| `data.projectDetail.noOfParkinfForSale` | 53% |
| `data.dev[].prjAppRegId` | 51% |
| `data.projectDetail.subDistCode` | 50% |
| `data.projectDetail.validTpName` | 50% |
| `data.projectDetail.totCarpetAreaUnderLayout` | 50% |
| `data.projectDetail.officeName` | 50% |
| `data.projectDetail.projectCertDocId` | 50% |
| `data.projectDetail.projectCertDocUId` | 50% |
| `data.dev[].waterSplyFlag` | 48% |
| `data.dev[].sewDisposalFlag` | 48% |
| `data.dev[].sewSolidWasteSource` | 48% |
| `data.dev[].sewSwimCapacityFlag` | 48% |
| `data.acrchlist[].projectAppRegId` | 47% |
| `data.projectDetail.tPNo` | 46% |
| `data.projectDetail.tPName` | 46% |
| `data.englist[].projectAppRegId` | 44% |
| `data.acrchlist[].joinOn` | 44% |
| `data.dev[].seawageDisDistance` | 43% |
| `data.englist[].joinOn` | 42% |
| `data.projectDetail.plotNo` | 38% |
| `data.projectDetail.finalPlotNo` | 38% |
| `data.projectDetail.subPlotNumber` | 38% |
| `data.projectDetail.areaOfParkinfForSale` | 29% |
| `data.dev[].internalDev[].areaOfExclusiveOpenTerrace` | 19% |
| `data.dev[].externalDev.extOtherDevSet[].extOtherDevId` | 14% |
| `data.dev[].externalDev.extOtherDevSet[].externalDevelopmentId` | 14% |
| `data.dev[].externalDev.extOtherDevSet[].developeBy` | 14% |
| `data.dev[].externalDev.extOtherDevSet[].workDesc` | 14% |
| `data.contr[].contractorId` | 13% |
| `data.contr[].contractortName` | 13% |
| `data.contr[].prjAppRegId` | 13% |
| `data.contr[].noofkeyprojectscompleted` | 12% |

Personal (excluded): `engemailId`, `mobileNo`, `structuEnggPanNo`, `emailId`

## `project_reg/public/getproject-doc/#.json`

9,405 saved responses · 19 fields used · 87 not stored · 10 personal

| Not stored | Fill |
|---|---|
| `data.findoc.docId` | 100% |
| `data.projectdoc.docId` | 100% |
| `data.projectdoc.projectSpecificDocId` | 100% |
| `data.projectdoc.approveSacPlanDocId` | 100% |
| `data.projectdoc.approveLayoutPlanDocId` | 100% |
| `data.projectdoc.landLocationFileDocId` | 100% |
| `data.projectdoc.areaDevelopmentDocId` | 100% |
| `data.projectdoc.brochureOfCurrentProjectDocId` | 100% |
| `data.projectdoc.approvedBuildingPlanPlottingPlanId` | 100% |
| `data.projectdoc.encumbranceCertificateDocId` | 98% |
| `data.projectdoc.allNOCsfromAuthoritiesId` | 98% |
| `data.projectdoc.declarationFormbDocId` | 97% |
| `data.projectdoc.titleClearanceCertificateId` | 97% |
| `data.projectdoc.titleReportId` | 97% |
| `data.projectdoc.performaForSaleOfAgreementId` | 94% |
| `data.projectdoc.performaOfAllotmentLetterDocId` | 94% |
| `data.projectdoc.performaforSaledeedUId` | 93% |
| `data.projectdoc.performaforSaledeed` | 93% |
| `data.projectdoc.propertyCardId3` | 92% |
| `data.findoc.auditedBalSheetDoc3Id` | 91% |
| `data.findoc.auditedBalSheetDoc3UId` | 91% |
| `data.findoc.auditedProfitLossSheetDoc3Id` | 91% |
| `data.findoc.auditedProfitLossSheetDoc3UId` | 91% |
| `data.findoc.cashFlowStmtFileDoc3Id` | 91% |
| `data.findoc.cashFlowStmtFileDoc3UId` | 91% |
| `data.projectdoc.auditorsDoc3Id` | 91% |
| `data.projectdoc.auditorsDoc3UId` | 91% |
| `data.projectdoc.incomeTaxReturn3Id` | 91% |
| `data.projectdoc.incomeTaxReturn3UId` | 91% |
| `data.findoc.auditedBalSheetDoc1Id` | 78% |
| `data.findoc.auditedBalSheetDoc1UId` | 78% |
| `data.findoc.auditedBalSheetDoc2_Id` | 78% |
| `data.findoc.auditedBalSheetDoc2_UId` | 78% |
| `data.findoc.auditedProfitLossSheetDoc1Id` | 78% |
| `data.findoc.auditedProfitLossSheetDoc1UId` | 78% |
| `data.findoc.auditedProfitLossSheetDoc2Id` | 78% |
| `data.findoc.auditedProfitLossSheetDoc2UId` | 78% |
| `data.findoc.cashFlowStmtFileDoc1Id` | 78% |
| `data.findoc.cashFlowStmtFileDoc1UId` | 78% |
| `data.findoc.cashFlowStmtFileDoc2Id` | 78% |
| `data.findoc.cashFlowStmtFileDoc2UId` | 78% |
| `data.projectdoc.auditorsDoc1Id` | 78% |
| `data.projectdoc.auditorsDoc1UId` | 78% |
| `data.projectdoc.auditorsDoc2Id` | 78% |
| `data.projectdoc.auditorsDoc2UId` | 78% |
| `data.projectdoc.incomeTaxReturn1Id` | 78% |
| `data.projectdoc.incomeTaxReturn1UId` | 78% |
| `data.projectdoc.incomeTaxReturn2Id` | 78% |
| `data.projectdoc.incomeTaxReturn2UId` | 78% |
| `data.projectdoc.agreementFileDocUId` | 66% |
| `data.projectdoc.agreementFileDocId` | 63% |
| `data.projectdoc.encumbranceCertificateDocIssuanceDate` | 54% |
| `data.projectdoc.declarationFormbDocIssuanceDate` | 54% |
| `data.findoc.projectRegId` | 53% |
| `data.findoc.auditedReportDoc1Id` | 53% |
| `data.findoc.auditedReportDoc1UId` | 53% |
| `data.findoc.auditedReportDoc2Id` | 53% |
| `data.findoc.auditedReportDoc2UId` | 53% |
| `data.findoc.auditedReportDoc3Id` | 53% |
| `data.findoc.auditedReportDoc3UId` | 53% |
| `data.projectdoc.projectRegId` | 53% |
| `data.projectdoc.commencementCertDocId` | 53% |
| `data.projectdoc.encumbranceCertificateDocIssuerName` | 53% |
| `data.projectdoc.encumbranceCertificateDocContact` | 53% |
| `data.projectdoc.projectRelatedDocId` | 53% |
| `data.projectdoc.projectRelatedDocUId` | 53% |
| `data.projectdoc.declarationFormbIssuerName` | 53% |
| `data.projectdoc.declarationFormbIssuerCONTACT` | 53% |
| `data.projectdoc.titleClearanceCertificateIssuanceDate` | 51% |
| `data.projectdoc.titleClearanceCertificateIssuerName` | 51% |
| `data.projectdoc.titleClearanceCertificateContact` | 51% |
| `data.projectdoc.titleReportIssueDate` | 51% |
| `data.projectdoc.titleReportIssuerName` | 51% |
| `data.projectdoc.titleReportContact` | 51% |
| `data.projectdoc.landIssuanceDate` | 50% |
| `data.projectdoc.landDocIssuerName` | 50% |
| `data.projectdoc.landDocContact` | 50% |
| `data.findoc.finYear1` | 47% |
| `data.findoc.finYear2` | 47% |
| `data.findoc.finYear3` | 47% |
| `data.projectdoc.propertyCardIdFlag` | 45% |
| `data.projectdoc.statutoryDocumentId` | 41% |
| `data.projectdoc.statutoryDocumentUId` | 41% |
| `data.projectdoc.drainageAffidavitId` | 33% |
| `data.projectdoc.drainageAffidavitUid` | 33% |
| `data.projectdoc.anyOtherDocumentId` | 32% |
| `data.projectdoc.anyOtherDocumentUId` | 32% |

Personal (excluded): `directorReportDoc1Id`, `directorReportDoc1UId`, `directorReportDoc2Id`, `directorReportDoc2UId`, `directorReportDoc3Id`, `directorReportDoc3UId`, `panCardDocId`, `panCardDocUId`, `projectphotoUId`, `projectphotoId`

## `project_reg/public/global-search#.json`

43 saved responses · 9 fields used · 15 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data[].isQEActive` | 98% |
| `data[].entityId` | 98% |
| `data[].entityType` | 98% |
| `data[].ptype` | 98% |
| `dataSize` | 98% |
| `totalPages` | 98% |
| `data[].pdate` | 95% |
| `data[].taluka` | 93% |
| `data[].entityName` | 93% |
| `data[].distName` | 93% |
| `data[].distCode` | 93% |
| `data[].maxarea` | 91% |
| `data[].maxcost` | 91% |
| `data[].minarea` | 91% |
| `data[].mincost` | 91% |

## `project_reg/public/project-app/get-project-details-for-qpr/#.json`

9,404 saved responses · 12 fields used · 15 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data.endDateAtTimeOfRegistration` | 100% |
| `data.projectAckNo` | 100% |
| `data.endDateAtTimeOfRegistrationStr` | 100% |
| `data.projectStartDateStr` | 100% |
| `data.inventoryCountDetails[].cnt` | 100% |
| `data.inventoryCountDetails[].block_name` | 100% |
| `data.projectStartDate` | 100% |
| `data.internalDevDetails[].internalDevId` | 100% |
| `data.internalDevDetails[].projectDevelopmentId` | 100% |
| `data.internalDevDetails[].typeOfInventory` | 100% |
| `data.internalDevDetails[].noOfInventory` | 100% |
| `data.projectRegNo` | 100% |
| `data.internalDevDetails[].prjRegId` | 63% |
| `data.internalDevDetails[].areaOfExclusive` | 49% |
| `data.internalDevDetails[].areaOfExclusiveOpenTerrace` | 16% |

## `project_reg/public/project-app/getproject-banks/#.json`

9,404 saved responses · 16 fields used · 15 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data.districtCode` | 100% |
| `data.stateCode` | 100% |
| `data.stateName` | 100% |
| `data.projectBankName` | 100% |
| `data.closingStr` | 100% |
| `data.openingStr` | 100% |
| `data.accountType` | 97% |
| `data.openingDate` | 93% |
| `data.closingTm` | 93% |
| `data.openingTm` | 93% |
| `data.passbookId` | 81% |
| `data.passbookUid` | 81% |
| `data.pincode` | 53% |
| `data.bankCode` | 48% |
| `data.openingBal` | 38% |

## `project_reg/public/projectAllApplications/#.json`

9,404 saved responses · 9 fields used · 2 not stored · 0 personal

| Not stored | Fill |
|---|---|
| `data[].appRegId` | 100% |
| `data[].submissionDate` | 100% |

## `quarter/public/getprojectqtrs/#.json`

9,404 saved responses · 15 fields used · 9 not stored · 2 personal

| Not stored | Fill |
|---|---|
| `data[].qusrterId` | 100% |
| `data[].projectRegNo` | 100% |
| `data[].qtrIndex` | 100% |
| `data[].extendedDate` | 100% |
| `data[].lastUpdatedOn` | 100% |
| `data[].reopenOn` | 100% |
| `data[].newQpr` | 100% |
| `data[].submittedOnTm` | 99% |
| `data[].popupmsg` | 72% |

Personal (excluded): `emailId`, `mobileNo`

## `user_reg/promoter/promoter#.json`

8,271 saved responses · 19 fields used · 39 not stored · 49 personal

| Not stored | Fill |
|---|---|
| `registrationCertificateId` | 100% |
| `registrationCertificateUId` | 100% |
| `stateName` | 100% |
| `districtCode` | 100% |
| `loginId` | 100% |
| `document[].prmId` | 100% |
| `tpDepartment` | 100% |
| `tpTeam` | 100% |
| `stateCode` | 98% |
| `assosiateList[].lastName` | 93% |
| `createdOn` | 92% |
| `moddifiedOn` | 87% |
| `entities_stateName` | 74% |
| `entities_stateCode` | 74% |
| `entities_districtName` | 74% |
| `entities_talukaName` | 74% |
| `entities_districtCode` | 73% |
| `entities_developerGroupName` | 57% |
| `enqiryList[].enqId` | 56% |
| `enqiryList[].activityStartDate` | 56% |
| `enqiryList[].authorityId` | 56% |
| `enqiryList[].authorityType` | 56% |
| `enqiryList[].authRemark` | 56% |
| `entities_pincode` | 53% |
| `entities_promoterEnterprise` | 51% |
| `entities_promoterAddress` | 51% |
| `enqiryList[].activityEndDate` | 48% |
| `enqiryList[].userRemark` | 42% |
| `entities_groupHistory` | 38% |
| `entities_ongoingProjects` | 38% |
| `entities_areaConstructed` | 37% |
| `entities_experienceGroupEntity` | 36% |
| `entities_experienceInState` | 34% |
| `entities_totalProjects` | 33% |
| `entities_websiteUrl` | 32% |
| `entities_proposedAreaConstructed` | 31% |
| `entities_totalAreaConstructed` | 24% |
| `entities_noOfProjectsCompleted` | 18% |
| `promoterFirstName` | 17% |

Personal (excluded): `emailId`, `companyRegistrationNumber`, `landLine1`, `panNo`, `mobileNo`, `companyRegCertificateDocId`, `companyRegCertificateDocUId`, `individualPhotoDocId`, `individualPhotoDocUId`, `panDocId`, `panDocUId`, `id`, `promoterId`, `associateAddress2`, `associatePan`, `associateAddress`, `assocaiteTalukaName`, `assocaiteDistrictCode`, `assocaiteDistrictName`, `assocaiteStateCode`, `assocaiteStateName`, `assocaitePinCode`, `assocaitePhotographId`, `assocaitePhotographUId`, `assocaiteMobileNumber`, `assocaiteEmailId`, `assocaitePANColorPDFId`, `assocaitePANColorPDFUId`, `assocaitePhtoId`, `assocaitePhotoUId`, `authsignPromoterId`, `authsignPan`, `authsignAddress`, `authsignAddress2`, `authsignTalukaName`, `authsignDistrictCode`, `authsignDistrictName`, `authsignStateCode`, `authsignStateName`, `authsignPinCode`, `authsignMobileNumber`, `authsignEmailId`, `authsignPANColorPDId`, `authsignPanColorPDUId`, `authsignPhotId`, `authsignPhotUId`, `authsignCerificatUId`, `authsignCerificatId`

