import mongoose from "mongoose";
const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });
const common = {
  archived: { type: Boolean, default: false },
  createdBy: ref("User"),
  updatedBy: ref("User"),
  referenceVersion: { type: Number, default: 0 },
};
const make = (name, fields, setup) => {
  const s = new Schema(fields, { timestamps: true, strict: true });
  setup?.(s);
  return mongoose.model(name, s);
};
export const AccPass = make("AccPass", {...common,passId:String,customerId:ref("Customer"),site:{type:String,enum:["Inbound","Outbound"]},month:String,amount:Number,notes:String},s=>s.index({customerId:1,site:1,month:1},{unique:true,partialFilterExpression:{archived:false}}));
export const User = make("User", {
  name: String,
  username: { type: String, unique: true, required: true },
  passwordHash: { type: String, select: false, required: true },
  sessionVersion:{type:Number,default:0,select:false},
  resetTokenHash:{type:String,select:false},resetExpiresAt:{type:Date,select:false},recoveryRequestedAt:{type:Date,select:false},
  role: { type: String, enum: ["ADMIN", "MANAGER", "DRIVER"], required: true },
  active: { type: Boolean, default: true },
  driverId: ref("Driver"),
});
User.schema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.passwordHash;delete ret.sessionVersion;delete ret.resetTokenHash;delete ret.resetExpiresAt;delete ret.recoveryRequestedAt;
    return ret;
  },
});
export const Vehicle = make("Vehicle", {
  ...common,
  vehicleId: { type: String, unique: true },
  vehicleNumber: { type: String, unique: true, required: true },
  vehicleType: String,
  customVehicleType: String,
  shiftHours:Number, branded:{type:Boolean,default:false},
  adcRate:{type:Number,default:0},amcRate:{type:Number,default:0},parkingMonthly:{type:Number,default:0},tollEntryMonthly:{type:Number,default:0},
  capacity: String,
  insuranceValid:{type:Boolean,default:false},insuranceExpiry:String,
  pucValid:{type:Boolean,default:false},pucExpiry:String,
  fitnessValid:{type:Boolean,default:false},fitnessExpiry:String,
  advertisingValid:{type:Boolean,default:false},advertisingExpiry:String,
  status: { type: String, default: "Active" },
  notes: String,
});
export const BrandedLog = make("BrandedLog", {
 ...common,logId:{type:String,unique:true},name:String,customerId:ref("Customer"),vehicleId:ref("Vehicle"),
 date:Date,openingKm:Number,closingKm:Number,distanceKm:Number,openingTime:String,closingTime:String,
 shiftHours:Number,totalHours:Number,held:{type:Boolean,default:false},holdLocation:String,airportFee:Number,
},s=>s.index({vehicleId:1,date:1,openingTime:1},{unique:true,partialFilterExpression:{archived:false}}));
export const WeeklyOff = make("WeeklyOff", {
 ...common,offId:{type:String,unique:true},name:String,customerId:ref("Customer"),vehicleId:ref("Vehicle"),date:Date,notes:String,
},s=>s.index({vehicleId:1,date:1},{unique:true,partialFilterExpression:{archived:false}}));
export const Agreement = make("Agreement", {
  ...common, agreementId: { type: String, unique: true }, name: String,
  vehicleId: ref("Vehicle"), customerId: ref("Customer"), site: String, fleetRateId: ref("FleetRate"),
  effectiveFrom: Date, effectiveTo: Date, deploymentDate: Date, contractYear: Number,
  shiftHours: Number, fixedKm: Number, fixedRate: Number, mileage: Number, fuelType: String,
  fuelRate: Number, amcRate: Number, serviceRate: Number, overtimeRate: Number,
  managementMonthly: Number, parkingMonthly: Number, airportEntryRate: Number,
  airportTaxable: { type: Boolean, default: false }, active: { type: Boolean, default: true }, notes: String,
});
export const FleetManager = make("FleetManager", {
  ...common,managerId:{type:String,unique:true},name:String,customerId:ref("Customer"),site:String,
  monthlySalary:Number,active:{type:Boolean,default:true},notes:String,
});
export const ShiftSettings = make("ShiftSettings", {
  _id:{type:String,default:"shifts"},entries:[{_id:false,hours:Number,monthlyKm:Number}],
  referenceVersion:{type:Number,default:0},archived:{type:Boolean,default:false},updatedBy:ref("User"),
});
export const TripRate = make("TripRate", {
  ...common, rateId:{type:String,unique:true}, vehicleType:{type:String,required:true},
  upTo50:Number,upTo150:Number,above150:Number,overtimeRate:Number,makeModel:String,pnqOvertimeRate:Number,
  active:{type:Boolean,default:true},
}, s=>s.index({vehicleType:1},{unique:true,partialFilterExpression:{archived:false,active:true}}));
export const CityRate = make("CityRate", {
 ...common,rateId:{type:String,unique:true},vehicleType:{type:String,required:true},makeModel:String,tripRate:Number,overtimeRate:Number,active:{type:Boolean,default:true},
},s=>s.index({vehicleType:1},{unique:true,partialFilterExpression:{archived:false,active:true}}));
export const FleetRate = make("FleetRate", {
  ...common, rateId: {type:String,unique:true}, name:String, customerId:ref("Customer"), site:String,
  vehicleType:String, shiftHours:Number, fixedRate:Number, serviceRate:Number, amcRate:Number,
  effectiveFrom:Date, effectiveTo:Date, active:{type:Boolean,default:true}, notes:String,
});
export const FuelCharge = make("FuelCharge", {
  ...common, chargeId:{type:String,unique:true}, name:String, vehicleId:ref("Vehicle"), customerId:ref("Customer"), site:String,
  periodFrom:Date, periodTo:Date, mileage:Number, fuelRate:Number, fuelType:String, notes:String,
});
export const VehicleExpense = make("VehicleExpense", {
  ...common, chargeId:{type:String,unique:true}, name:String, vehicleId:ref("Vehicle"), customerId:ref("Customer"), site:String,
  date:Date, category:String, quantity:Number, rate:Number, notes:String,
});
export const AirportExpense = make("AirportExpense", {
  ...common, chargeId:{type:String,unique:true}, name:String, vehicleId:ref("Vehicle"), customerId:ref("Customer"), site:String,
  date:Date, quantity:Number, rate:Number, notes:String,
});
export const BillingClaim = make("BillingClaim", {
  key: { type: String, unique: true }, invoiceId: ref("Invoice"),
});
export const Driver = make("Driver", {
  ...common,
  driverId: { type: String, unique: true },
  fullName: String,
  phone: String,
  licenseNumber: String,
  licenseExpiry: Date,
  age: Number,
  experienceYears: Number,
  address: String,
  status: { type: String, default: "Active" },
  assignedVehicleId: ref("Vehicle"),
  notes: String,
});
export const Customer = make("Customer", {
  ...common,
  customerId: { type: String, unique: true },
  companyName: String,
  contactPerson: String,
  phone: String,
  email: String,
  address: String,
  city: String,
  state: String,
  stateCode: String,
  gstin: String,
  dhlGstin: String,
  creditDays: { type: Number, default: 30 },
  openingBalance: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  notes: String,
});
export const Route = make("Route", {
  ...common,
  routeId: { type: String, unique: true },
  routeName: String, site:String,
  pickupLocation: String,
  dropLocation: String,
  category: String,
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  notes: String,
});
export const Rate = make("Rate", {
  ...common,
  rateId: { type: String, unique: true },
  routeId: ref("Route"),
  vehicleType: String,
  minKm: Number,
  maxKm: Number,
  minExclusive: Boolean,
  baseHours: Number,
  baseRate: Number,
  perKmRate: Number,
  perHourRate: Number,
  overtimeRate: Number,
  billingMethod: String,
  effectiveFrom: Date,
  effectiveTo: Date,
  active: { type: Boolean, default: true },
  notes: String,
});
const entry = new Schema(
  {
    awbNumber: String, customerName: String, sdcCharges: Number,
    openingKm: Number, closingKm: Number, additionalKm: Number, additionalServices: Number,
    airportEntries: Number, fuelLitres: Number,
    challanNumber: String,
    huNumber: String,
    billingGroup: String,
    closingDate: String,
    overtimeKm: Number,
    tripCharges: Number,
    tollParking: Number,
    totalServiceCharges: Number,
    srNo: Number,
    date: Date,
    vehicleNo: String,
    chaName: String,
    vehicleType: String,
    openingTime: String,
    mrbArrivalTime: String,
    closingTime: String,
    perTripHours: Number,
    totalHours: Number,
    gtInHours: Number,
    gtAmount: Number,
    distanceKm: Number,
    pickupLocation: String,
    dropLocation: String,
    remarks: String,
  },
  { _id: false },
);
export const Trip = make(
  "Trip",
  {
    archived: { type: Boolean, default: false },
    adhocService:String,distanceBand:String,nightDetention:Boolean,parkingSnapshot:Number,
    site: String, dutyKind: { type: String, default: "Adhoc" },
    tripId: { type: String, unique: true },
    customerId: ref("Customer"),
    vehicleId: ref("Vehicle"),
    driverId: ref("Driver"),
    routeId: ref("Route"),
    tripType: String,
    pickupLocation: String,
    dropLocation: String,
    vehicleType: String,
    vehicleNumber: String,
    periodFrom: Date,
    periodTo: Date,
    distanceKm: Number,
    totalHours: Number,
    billingMethod: String,
    ratePerTrip: Number,
    perKmRate: Number,
    perHourRate: Number,
    overtimeRate: Number,
    baseDutyHours: Number,
    baseAmount: Number,
    overtimeHours: Number,
    overtimeAmount: Number,
    extraAmount: Number,
    deductionAmount: Number,
    subtotal: Number,
    totalAmount: Number,
    calculation: Schema.Types.Mixed,
    rateSnapshot: Schema.Types.Mixed,
    override: Schema.Types.Mixed,
    entries: [entry],
    status: { type: String, default: "Draft" },
    operationalCompleted: { type: Boolean, default: false },
    notes: String,
    source: String,
    importFingerprint: String,
    importSource: Schema.Types.Mixed,
    manualAmount: Number,
    overrideAmount: Number,
    overrideReason: String,
    createdBy: ref("User"),
    updatedBy: ref("User"),
  },
  (s) => {
    s.index({ periodFrom: 1, status: 1, customerId: 1 });
    s.index(
      { importFingerprint: 1 },
      {
        unique: true,
        partialFilterExpression: { importFingerprint: { $type: "string" } },
      },
    );
  },
);
export const Invoice = make(
  "Invoice",
  {
    billingType: { type: String, default: "Adhoc" }, site: String,
    supportingTripIds: [ref("Trip")], vehicleIds: [ref("Vehicle")],
    narration: Schema.Types.Mixed, lineItems: [Schema.Types.Mixed],
    tripSnapshot: [Schema.Types.Mixed], nonTaxableAmount: Number,
    reviewToken: String,
    invoiceNumber: { type: String, unique: true },
    invoiceDate: Date,
    dueDate: Date,
    customerId: ref("Customer"),
    tripIds: [ref("Trip")],
    invoicedTo: String,
    billingAddress: String,
    periodFrom: Date,
    periodTo: Date,
    location: String,
    gstin: String,
    dhlGstin: String,
    sacNo: String,
    state: String,
    stateCode: String,
    placeOfSupply: String,
    invoiceMonth: String,
    description: String,
    baseAmount: Number,
    cgstRate: Number,
    sgstRate: Number,
    igstRate: Number,
    cgstAmount: Number,
    sgstAmount: Number,
    igstAmount: Number,
    roundOff: Number,
    totalAmount: Number,
    amountInWords: String,
    status: { type: String, default: "Pending" },
    receivedGuard: { type: Number, default: 0 },
    companySnapshot: Schema.Types.Mixed,
    cancellationReason: String,
    createdBy: ref("User"),
    updatedBy: ref("User"),
  },
  (s) => {
    s.index({ status: 1, invoiceDate: 1 });
    s.index(
      { tripIds: 1 },
      {
        unique: true,
        partialFilterExpression: {
          status: { $in: ["Pending", "Partially Paid", "Paid", "Overdue"] },
          "tripIds.0": { $exists: true },
        },
      },
    );
  },
);
export const Payment = make("Payment", {
  paymentId: { type: String, unique: true },
  invoiceId: ref("Invoice"),
  customerId: ref("Customer"),
  paymentDate: Date,
  amount: Number,
  paymentMode: String,
  referenceNumber: String,
  notes: String,
  recordedBy: ref("User"),
});
export const Counter = mongoose.model(
  "Counter",
  new Schema({ _id: String, value: { type: Number, default: 0 } }),
);
export const ImportBatch = make("ImportBatch", {
  originalFilename: String,
  importedBy: ref("User"),
  importedAt: Date,
  hash: { type: String, unique: true },
  headers: [String],
  rows: [Schema.Types.Mixed],
  mapping: Schema.Types.Mixed,
  rowCount: Number,
  successfulRows: Number,
  failedRows: Number,
  tripId: ref("Trip"),
  tripIds: [ref("Trip")],
  selectedSheet: String,
  sheetNames: [String],
  confirmed: { type: Boolean, default: false },
});
export const Audit = make("Audit", {
  entity: String,
  entityId: Schema.Types.ObjectId,
  previousValue: Schema.Types.Mixed,
  newValue: Schema.Types.Mixed,
  reason: String,
  changedBy: ref("User"),
});
export const masters = { accPasses:AccPass,
  brandedLogs:BrandedLog,weeklyOffs:WeeklyOff, fleetManagers: FleetManager, cityRates:CityRate, tripRates: TripRate, agreements: Agreement, fleetRates: FleetRate, fuelCharges: FuelCharge, vehicleExpenses: VehicleExpense, airportExpenses: AirportExpense,
  vehicles: Vehicle,
  drivers: Driver,
  customers: Customer,
  routes: Route,
  rates: Rate,
};

export const CompanyProfile = mongoose.model(
  "CompanyProfile",
  new Schema(
    {
      _id: { type: String, default: "company" },
      name: String,
      address: String,
      phone: String,
      email: String,
      gstin: String,
      pan: String,
      stateCode: String,
      bankName: String,
      bankAccount: String,
      bankIfsc: String,
      tagline: String,
      disputeClause: String,
      interestClause: String,
      paymentClause: String,
      invoiceDueDays: { type: Number, default: 45 },
      updatedBy: ref("User"),
    },
    { timestamps: true },
  ),
);

export const GstRecord=make("GstRecord",{archived:{type:Boolean,default:false},billKey:{type:String,required:true,unique:true},billNumber:String,customerName:String,customerGstin:String,billDate:Date,location:String,serviceDescription:String,taxableValue:Number,toll:Number,totalAmount:Number,igstAmount:Number,cgstAmount:Number,sgstAmount:Number,roundOff:Number,totalBillAmount:Number,receiveDate:Date,paymentDetails:String,receivedAmount:Number,differenceTds:Number,createdBy:ref("User"),updatedBy:ref("User")},s=>s.index({billDate:1}));

export const ReminderSettings=make("ReminderSettings",{_id:{type:String,default:"expiry"},enabled:{type:Boolean,default:false},recipients:[String],updatedBy:ref("User")});
export const ReminderDelivery=make("ReminderDelivery",{_id:String,day:String,vehicleId:ref("Vehicle"),kind:String,expiryDate:String,recipient:String,state:{type:String,default:"Pending"},lockUntil:Date,retryAt:Date,attempts:{type:Number,default:0},providerId:String,sentAt:Date,lastError:String},s=>s.index({day:1,state:1}));

export const VehicleMaintenance = make(
  "VehicleMaintenance",
  {
    ...common,
    maintenanceId: { type: String, unique: true },
    vehicleId: ref("Vehicle"),
    workDone: { type: String, required: true },
    date: { type: Date, required: true },
    location: { type: String, default: "" },
    invoiceNumber: { type: String, default: "" },
    amount: { type: Number, default: null },
    notes: { type: String, default: "" },
  },
  (s) => s.index({ vehicleId: 1, date: -1, archived: 1 }),
);
masters.maintenance = VehicleMaintenance;

export const DriverRoster = make(
  "DriverRoster",
  {
    ...common,
    rosterId: { type: String, unique: true },
    roleType: { type: String, enum: ["DRIVER", "SUPERVISOR"], default: "DRIVER" },
    location: { type: String, default: "BOM GTW" },
    vehicleId: ref("Vehicle"),
    vehicleNumber: { type: String, default: "" },
    driverId: ref("Driver"),
    personName: { type: String, required: true },
    contactNo: { type: String, default: "" },
    sortOrder: { type: Number, default: 0 },
    date: { type: Date, required: true },
    shift: { type: String, required: true },
  },
  (s) => s.index({ date: 1, roleType: 1, archived: 1 }),
);
