import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const STORAGE_KEY = 'dharti-language';

const HI = {
  'Home': 'होम', 'Marketplace': 'बाज़ार', 'Equipment Marketplace': 'कृषि उपकरण बाज़ार',
  'My Bookings': 'मेरी बुकिंग', 'Equipment Schedule': 'उपकरण शेड्यूल', 'My Fields': 'मेरे खेत',
  'Payments': 'भुगतान', 'Notifications': 'सूचनाएँ', 'Support': 'सहायता', 'Profile': 'प्रोफ़ाइल',
  'Settings': 'सेटिंग्स', 'Dashboard': 'डैशबोर्ड', 'Business Profile': 'व्यवसाय प्रोफ़ाइल',
  'Equipment': 'उपकरण', 'Add Equipment': 'उपकरण जोड़ें', 'Categories': 'श्रेणियाँ',
  'Coupons': 'कूपन', 'Bookings': 'बुकिंग', 'Operators': 'ऑपरेटर', 'Maintenance': 'रखरखाव',
  'Expenses': 'खर्च', 'Earnings': 'कमाई', 'Assigned Jobs': 'दिए गए काम', 'Active Trip': 'चालू यात्रा',
  'Job History': 'काम का इतिहास', 'Fuel Logs': 'ईंधन रिकॉर्ड', 'Farmers': 'किसान',
  'Rental Owners': 'किराया मालिक', 'Reports': 'रिपोर्ट', 'Support Tickets': 'सहायता अनुरोध',
  'Login': 'लॉगिन', 'Log in': 'लॉगिन', 'Logout': 'लॉगआउट', 'Register': 'रजिस्टर करें',
  'Create account': 'खाता बनाएँ', 'Go to Dashboard': 'डैशबोर्ड खोलें', 'Become a Rental Partner': 'किराया पार्टनर बनें',
  'Search': 'खोजें', 'Search equipment': 'उपकरण खोजें', 'Search equipment name or brand...': 'उपकरण का नाम या ब्रांड खोजें...',
  'Search tractors, harvesters, pumps...': 'ट्रैक्टर, हार्वेस्टर, पंप खोजें...', 'Village / District': 'गाँव / ज़िला',
  'District or Village': 'ज़िला या गाँव', 'Use Current Location': 'मेरी मौजूदा जगह इस्तेमाल करें', 'My Location': 'मेरी जगह',
  'Explore Equipment': 'उपकरण देखें', 'Browse by Category': 'श्रेणी के अनुसार देखें',
  'Find the right machinery for your farming needs.': 'खेती की ज़रूरत के लिए सही मशीन चुनें।',
  'View All': 'सभी देखें', 'View All Equipment': 'सभी उपकरण देखें', 'All Tools &': 'सभी औज़ार और',
  'All Categories': 'सभी श्रेणियाँ', 'Filter by category': 'श्रेणी चुनें',
  'Explore Nearby': 'आस-पास देखें', 'Rental Equipment': 'किराये के उपकरण', 'Near You': 'आपके पास',
  'Discover agricultural equipment available for rent around your location.': 'अपने आस-पास किराये के कृषि उपकरण देखें।',
  'Find your next': 'अपनी अगली', 'field-ready': 'खेत के लिए तैयार', 'machine': 'मशीन',
  'Verified rental partners': 'सत्यापित किराया पार्टनर', 'Search by village or district': 'गाँव या ज़िले से खोजें',
  'Explore equipment': 'उपकरण खोजें', 'Narrow down by machine, place, rate or service.': 'मशीन, जगह, किराया या सेवा के अनुसार फ़िल्टर करें।',
  'listings': 'लिस्टिंग', 'Quick Filters:': 'त्वरित फ़िल्टर:', 'Any Pricing Unit': 'कोई भी किराया इकाई',
  'Per Hour': 'प्रति घंटा', 'Per Acre': 'प्रति एकड़', 'Per Day': 'प्रतिदिन', 'Per Week': 'प्रति सप्ताह',
  'Operator Included': 'ऑपरेटर शामिल', 'Delivery Available': 'डिलीवरी उपलब्ध', 'Use my location': 'मेरी जगह इस्तेमाल करें',
  'Clear nearby filter': 'आस-पास का फ़िल्टर हटाएँ', 'Sort: Newest': 'क्रम: नए पहले', 'Price: Low to High': 'किराया: कम से ज़्यादा',
  'Price: High to Low': 'किराया: ज़्यादा से कम', 'Featured First': 'चुनिंदा पहले', 'Most booked': 'सबसे ज़्यादा बुक किए गए',
  'Nearest First': 'नज़दीकी पहले', 'Available Offers': 'उपलब्ध ऑफ़र', 'Coupon Available': 'कूपन उपलब्ध',
  'No matching equipment found': 'इससे मेल खाता उपकरण नहीं मिला',
  'Try clearing some filters or searching a different district.': 'कुछ फ़िल्टर हटाएँ या दूसरे ज़िले में खोजें।',
  'Reset Filters': 'फ़िल्टर रीसेट करें', 'Previous': 'पिछला', 'Next': 'अगला', 'Page': 'पेज', 'of': 'में से', 'items': 'आइटम',
  'View Details': 'विवरण देखें', 'Trusted Equipment': 'विश्वसनीय उपकरण', 'Find Nearby Rentals': 'आस-पास किराया खोजें',
  'Easy Booking': 'आसान बुकिंग', 'SMART AGRICULTURE RENTAL PLATFORM': 'स्मार्ट कृषि किराया प्लेटफ़ॉर्म',
  'Rent Smart.': 'समझदारी से किराये पर लें।', 'Farm Better.': 'बेहतर खेती करें।', 'Grow More.': 'ज़्यादा उगाएँ।',
  'Loading page…': 'पेज लोड हो रहा है…', 'Loading...': 'लोड हो रहा है…', 'Loading': 'लोड हो रहा है…',
  'Welcome back,': 'वापसी पर स्वागत है,', 'Open menu': 'मेन्यू खोलें', 'Close menu': 'मेन्यू बंद करें',
  'Growing Together': 'साथ मिलकर आगे बढ़ें', 'All rights reserved.': 'सर्वाधिकार सुरक्षित।', 'Made with': 'बनाया गया',
  'for Indian farmers': 'भारतीय किसानों के लिए', 'How It Works': 'यह कैसे काम करता है', 'About Dharti': 'धरती के बारे में',
  'Contact': 'संपर्क', 'About': 'परिचय', 'Privacy Policy': 'गोपनीयता नीति', 'Terms and Conditions': 'नियम और शर्तें',
  'Help Center': 'सहायता केंद्र', 'Need help?': 'मदद चाहिए?', 'Learn More': 'और जानें', 'Learn how rentals work': 'किराये की प्रक्रिया जानें',
  'Browse available farm equipment': 'उपलब्ध कृषि उपकरण देखें', 'Explore machinery by category': 'श्रेणी के अनुसार मशीनें देखें',
  'Find equipment for your field': 'अपने खेत के लिए उपकरण खोजें', 'Available equipment': 'उपलब्ध उपकरण',
  'No equipment found nearby': 'आस-पास कोई उपकरण नहीं मिला', 'Try another district or browse all available equipment.': 'दूसरा ज़िला चुनें या सभी उपलब्ध उपकरण देखें।',
  'Rental Equipment Near You': 'आपके आस-पास किराये के उपकरण', 'All Tools & Equipment': 'सभी औज़ार और उपकरण',
  'Discover tractors, harvesters, irrigation tools and agricultural machinery available for rent.': 'किराये के लिए ट्रैक्टर, हार्वेस्टर, सिंचाई के औज़ार और कृषि मशीनें देखें।',
  'Select language': 'भाषा चुनें',
  'English': 'अंग्रेज़ी', 'Hindi': 'हिन्दी', 'Language': 'भाषा', 'Current language': 'मौजूदा भाषा',
  'Something went wrong': 'कुछ गड़बड़ हुई', 'Save': 'सहेजें', 'Cancel': 'रद्द करें', 'Confirm': 'पुष्टि करें',
  'Submit': 'जमा करें', 'Edit': 'बदलें', 'Delete': 'हटाएँ', 'Close': 'बंद करें', 'Back': 'वापस', 'Continue': 'जारी रखें',
  'Status': 'स्थिति', 'Date': 'तारीख', 'Name': 'नाम', 'Email': 'ईमेल', 'Phone': 'फ़ोन', 'Location': 'जगह',
  'Price': 'किराया', 'Total': 'कुल', 'Available': 'उपलब्ध', 'Unavailable': 'अनुपलब्ध', 'Required': 'ज़रूरी',
  'Profile updated successfully': 'प्रोफ़ाइल अपडेट हो गई', 'Your changes were saved successfully.': 'आपके बदलाव सहेज दिए गए।',
  'Logged out successfully': 'सफलतापूर्वक लॉगआउट हो गया', 'Page not found': 'पेज नहीं मिला',
  'Back to Home': 'होम पर वापस जाएँ', 'Back to sign in': 'लॉगिन पर वापस जाएँ', 'Return to sign in': 'लॉगिन पर लौटें',
  'Sign in': 'साइन इन करें', 'Sign in to Dharti Agri Rental': 'धरती एग्री रेंटल में साइन इन करें',
  'Create an account': 'खाता बनाएँ', 'Create your account': 'अपना खाता बनाएँ', 'Already registered?': 'पहले से रजिस्टर हैं?',
  'New to Dharti?': 'धरती पर नए हैं?', 'Forgot password?': 'पासवर्ड भूल गए?', 'Reset your password': 'अपना पासवर्ड रीसेट करें',
  'Request a reset link': 'रीसेट लिंक मँगाएँ', 'Choose a new password': 'नया पासवर्ड चुनें', 'New password': 'नया पासवर्ड',
  'Use at least 8 characters.': 'कम से कम 8 अक्षर इस्तेमाल करें।', 'Password': 'पासवर्ड', 'Full Name': 'पूरा नाम',
  'Full name': 'पूरा नाम', 'Email Address': 'ईमेल पता', 'Email address': 'ईमेल पता', 'Mobile Number (India)': 'मोबाइल नंबर (भारत)',
  'Mobile (10 digits or +91...)': 'मोबाइल (10 अंक या +91...)', 'I am a': 'मैं हूँ', 'I am continuing as': 'मैं इस रूप में जारी हूँ',
  'Or sign in with email': 'या ईमेल से साइन इन करें', 'Enter your email and we’ll send password reset instructions if an account exists.': 'अपना ईमेल दर्ज करें। खाता होने पर पासवर्ड रीसेट करने के निर्देश भेजे जाएँगे।',
  'If an account exists for that email, password reset instructions have been sent.': 'यदि इस ईमेल पर खाता है, तो पासवर्ड रीसेट निर्देश भेज दिए गए हैं।',
  'This reset link is incomplete. Request a new one to continue.': 'यह रीसेट लिंक अधूरा है। जारी रखने के लिए नया लिंक मँगाएँ।',
  'Farmer Dashboard': 'किसान डैशबोर्ड', 'Rental Owner Dashboard': 'किराया मालिक डैशबोर्ड', 'Operator Dashboard': 'ऑपरेटर डैशबोर्ड',
  'Super Admin Dashboard': 'सुपर एडमिन डैशबोर्ड', 'Farmer Profile': 'किसान प्रोफ़ाइल', 'My Profile': 'मेरी प्रोफ़ाइल',
  'My Equipment Fleet': 'मेरे उपकरण', 'Equipment Listings': 'उपकरण लिस्टिंग', 'Equipment Management': 'उपकरण प्रबंधन',
  'Equipment Schedule & Tracking': 'उपकरण शेड्यूल और ट्रैकिंग', 'Equipment schedule & activity': 'उपकरण शेड्यूल और गतिविधि',
  'Active Jobs': 'चालू काम', 'Upcoming & Active Jobs': 'आने वाले और चालू काम', 'Completed Jobs': 'पूरे हुए काम',
  'No assigned jobs': 'कोई काम नहीं दिया गया', 'No jobs assigned': 'कोई काम नहीं दिया गया', 'No bookings found': 'कोई बुकिंग नहीं मिली',
  'No bookings yet': 'अभी कोई बुकिंग नहीं', 'No matching records.': 'कोई मेल खाता रिकॉर्ड नहीं मिला।',
  'No equipment found': 'कोई उपकरण नहीं मिला', 'No equipment listed yet': 'अभी कोई उपकरण सूचीबद्ध नहीं',
  'No equipment listings yet': 'अभी कोई उपकरण लिस्टिंग नहीं', 'No saved fields yet': 'अभी कोई खेत सेव नहीं है',
  'No payment records': 'कोई भुगतान रिकॉर्ड नहीं', 'No support tickets': 'कोई सहायता अनुरोध नहीं', 'No results found': 'कोई नतीजा नहीं मिला',
  'No categories match your search.': 'आपकी खोज से मेल खाती श्रेणी नहीं मिली।', 'No equipment categories are available yet.': 'अभी कोई उपकरण श्रेणी उपलब्ध नहीं है।',
  'Add Field': 'खेत जोड़ें', 'Add Operator': 'ऑपरेटर जोड़ें', 'Add stock item': 'स्टॉक आइटम जोड़ें', 'Add subsidy claim': 'सब्सिडी दावा जोड़ें',
  'Edit Equipment': 'उपकरण बदलें', 'Edit Profile': 'प्रोफ़ाइल बदलें', 'Edit My Profile': 'मेरी प्रोफ़ाइल बदलें',
  'Business Information': 'व्यवसाय की जानकारी', 'Business Address & Rental Area': 'व्यवसाय का पता और किराया क्षेत्र',
  'Business Address & Rentals': 'व्यवसाय का पता और किराया', 'Personal & Business': 'व्यक्तिगत और व्यवसाय',
  'Personal Information': 'व्यक्तिगत जानकारी', 'Tax & Payout Information': 'कर और भुगतान जानकारी', 'Tax, Payout & Security': 'कर, भुगतान और सुरक्षा',
  'Update your contact, business, address and payout details.': 'अपना संपर्क, व्यवसाय, पता और भुगतान विवरण अपडेट करें।',
  'Saved Fields': 'सेव किए खेत', 'Field Name': 'खेत का नाम', 'Farm Details': 'खेत की जानकारी', 'Crop Type (e.g. Wheat, Soybean)': 'फ़सल का प्रकार (जैसे गेहूँ, सोयाबीन)',
  'Area in acres': 'एकड़ में क्षेत्रफल', 'Acres': 'एकड़', 'Acres per bigha (local)': 'स्थानीय बीघा प्रति एकड़', 'Bigha': 'बीघा',
  'Or convert local bigha to acres': 'या स्थानीय बीघा को एकड़ में बदलें', 'District': 'ज़िला', 'Village': 'गाँव', 'State': 'राज्य', 'Pincode': 'पिनकोड',
  'Start Date & Time': 'शुरुआत की तारीख और समय', 'End Date & Time': 'समाप्ति की तारीख और समय', 'Start hour meter': 'शुरुआती मीटर रीडिंग',
  'End hour meter': 'अंतिम मीटर रीडिंग', 'Area completed (acres)': 'पूरा किया क्षेत्रफल (एकड़)', 'Work notes': 'काम की जानकारी',
  'Finished field photos': 'पूरे खेत की तस्वीरें', 'Record completed field work': 'पूरा खेत का काम दर्ज करें', 'Complete Work': 'काम पूरा करें',
  'Completed field work': 'पूरा किया खेत का काम', 'Confirm Return': 'वापसी की पुष्टि करें', 'Complete & Settle Deposit': 'पूरा करें और जमा राशि का हिसाब करें',
  'Damage deduction amount': 'नुकसान की कटौती राशि', 'Damage reason': 'नुकसान का कारण', 'Damage reason (optional)': 'नुकसान का कारण (वैकल्पिक)',
  'Payment status': 'भुगतान की स्थिति', 'Booking status': 'बुकिंग की स्थिति', 'Booking return status': 'वापसी की स्थिति',
  'Amount due': 'देय राशि', 'Estimated Total': 'अनुमानित कुल', 'Final price:': 'अंतिम किराया:', 'Rental after discounts': 'छूट के बाद किराया',
  'Rental duration:': 'किराये की अवधि:', 'Rental price (₹)': 'किराया (₹)', 'Delivery charge (₹)': 'डिलीवरी शुल्क (₹)',
  'Refundable security deposit': 'वापसी योग्य सुरक्षा जमा', 'Deposit:': 'जमा राशि:', 'Refund': 'रिफ़ंड', 'Refunds': 'रिफ़ंड', 'Cash': 'नकद', 'UPI': 'यूपीआई',
  'Collection mode': 'राशि लेने का तरीका', 'Record full payment:': 'पूरा भुगतान दर्ज करें:', 'Pending Payments': 'बाकी भुगतान', 'Pending Returns': 'बाकी वापसी',
  'Overdue Alerts': 'देरी की सूचनाएँ', 'Return Reminders': 'वापसी की याद दिलाना', 'Upcoming Rentals': 'आने वाले किराये',
  'Recent Bookings': 'हाल की बुकिंग', 'Recent Platform Bookings': 'हाल की प्लेटफ़ॉर्म बुकिंग', 'Financial Summary': 'वित्तीय सारांश',
  'Income, cost and utilization by machine': 'मशीन के अनुसार आय, लागत और उपयोग', 'Outstanding by village': 'गाँव के अनुसार बाकी राशि',
  'Total Bookings': 'कुल बुकिंग', 'Total Earnings': 'कुल कमाई', 'Total Operating Expenses': 'कुल संचालन खर्च', 'Total Users': 'कुल उपयोगकर्ता',
  'Total Land Area (Acres)': 'कुल खेती क्षेत्र (एकड़)', 'This Month': 'इस महीने', 'Last 7 Days': 'पिछले 7 दिन', "Today's Earnings": 'आज की कमाई',
  'Gross Rental Volume': 'कुल किराया कारोबार', 'Net Collected': 'कुल प्राप्त राशि', 'Net Operating Profit': 'शुद्ध संचालन लाभ', 'Fuel Spend': 'ईंधन खर्च',
  'Spare parts stock': 'स्पेयर पार्ट्स स्टॉक', 'Cost per unit': 'प्रति यूनिट लागत', 'Low stock': 'कम स्टॉक', 'Low stock at': 'कम स्टॉक सीमा',
  'Low stock threshold': 'कम स्टॉक की सीमा', 'Part name': 'पार्ट का नाम', 'Equipment subsidy claims': 'उपकरण सब्सिडी दावे',
  'Purchase cost ₹': 'खरीद लागत ₹', 'Percent (40)': 'प्रतिशत (40)', 'Application reference': 'आवेदन संदर्भ',
  'Track purchase cost, the expected 40% claim, reference, and approval/payment status.': 'खरीद लागत, अनुमानित 40% दावा, संदर्भ और मंज़ूरी/भुगतान की स्थिति देखें।',
  'Create a Support Ticket': 'सहायता अनुरोध बनाएँ', 'Create a ticket': 'अनुरोध बनाएँ', 'New ticket': 'नया अनुरोध',
  'Contact support': 'सहायता से संपर्क करें', 'Contact us': 'हमसे संपर्क करें', 'Contact our team': 'हमारी टीम से संपर्क करें',
  'Subject': 'विषय', 'Description': 'विवरण', 'Reply': 'जवाब दें', 'Reopen ticket': 'अनुरोध फिर खोलें', 'Ticket status': 'अनुरोध की स्थिति',
  'Ticket priority': 'अनुरोध की प्राथमिकता', 'Internal note': 'आंतरिक नोट',
  'Could not load your profile. Refresh the page and try again.': 'प्रोफ़ाइल लोड नहीं हुई। पेज रीफ़्रेश करके फिर कोशिश करें।',
  'Please check your connection and try again.': 'कनेक्शन जाँचकर फिर कोशिश करें।', 'Try Again': 'फिर कोशिश करें', 'Try again': 'फिर कोशिश करें', 'Retry': 'दोबारा कोशिश करें',
  'Could not load equipment.': 'उपकरण लोड नहीं हुए।', 'Could not load reports for the selected filters. Check the connection and retry.': 'चुने फ़िल्टर की रिपोर्ट लोड नहीं हुई। कनेक्शन जाँचकर फिर कोशिश करें।',
  'Could not load the Super Admin Dashboard. Check the connection and retry.': 'सुपर एडमिन डैशबोर्ड लोड नहीं हुआ। कनेक्शन जाँचकर फिर कोशिश करें।',
  'Could not load categories. Retry the page.': 'श्रेणियाँ लोड नहीं हुईं। पेज फिर खोलें।', 'Could not load coupons. Retry the page.': 'कूपन लोड नहीं हुए। पेज फिर खोलें।',
  'No active categories are available.': 'कोई सक्रिय श्रेणी उपलब्ध नहीं है।', 'No outstanding bookings.': 'कोई बकाया बुकिंग नहीं।',
  'All account statuses': 'खाते की सभी स्थितियाँ', 'All equipment': 'सभी उपकरण', 'All farmers': 'सभी किसान', 'All owners': 'सभी मालिक',
  'All statuses': 'सभी स्थितियाँ', 'All tickets': 'सभी अनुरोध', 'Filter by account status': 'खाते की स्थिति से फ़िल्टर करें',
  'Amount': 'राशि', 'Quantity': 'मात्रा', 'Method': 'तरीका', 'Role': 'भूमिका',
  'Active': 'सक्रिय', 'Inactive': 'निष्क्रिय', 'Pending': 'लंबित', 'Completed': 'पूरा हुआ', 'Rejected': 'अस्वीकृत', 'Verified': 'सत्यापित',
  'Suspended': 'निलंबित', 'Apply': 'लागू करें', 'Apply report filters': 'रिपोर्ट फ़िल्टर लागू करें', 'Clear Filters': 'फ़िल्टर हटाएँ',
  'Export CSV': 'CSV डाउनलोड करें', 'Approve': 'मंज़ूर करें', 'Reject': 'अस्वीकार करें', 'Mark All Read': 'सभी पढ़े हुए करें',
  'Mark read': 'पढ़ा हुआ करें', 'All notification types': 'सभी सूचना प्रकार', 'You’re all caught up': 'सभी सूचनाएँ देख लीं',
  'Frequently asked questions': 'अक्सर पूछे जाने वाले सवाल', 'Browse common questions': 'आम सवाल देखें', 'Quick answers about equipment and bookings': 'उपकरण और बुकिंग के आसान जवाब',
  'Quality You Can Trust': 'भरोसेमंद गुणवत्ता', 'Good equipment should be within reach.': 'अच्छे उपकरण आपकी पहुँच में होने चाहिए।',
  'The right machine. The right moment.': 'सही मशीन, सही समय पर।', 'Ready for the next season?': 'अगले मौसम के लिए तैयार हैं?',
  "Let's get the right equipment to work.": 'आइए, सही उपकरण से काम शुरू करें।', "Let's make your next step easier.": 'आपका अगला कदम आसान बनाएँ।',
  'List your equipment. Reach more farmers. Earn through rentals.': 'अपने उपकरण सूचीबद्ध करें। ज़्यादा किसानों तक पहुँचें और किराये से कमाएँ।',
  'For farmers': 'किसानों के लिए', 'For rental partners': 'किराया पार्टनर के लिए', 'For equipment owners': 'उपकरण मालिकों के लिए',
  'Unlock Rental Income': 'किराये से कमाई शुरू करें', 'Get started as an owner': 'मालिक के रूप में शुरू करें',
  'Answers based on the marketplace, booking, owner, and payment workflows in this platform.': 'इस प्लेटफ़ॉर्म के बाज़ार, बुकिंग, मालिक और भुगतान प्रक्रिया पर आधारित जवाब।',
  'Dharti Agri Rental': 'धरती एग्री रेंटल', 'Empowering farmers with smarter rentals': 'स्मार्ट किराये से किसानों को सशक्त बनाना',
  'Farm Smarter, Rent Better.': 'बेहतर किराया, स्मार्ट खेती।', 'Nearby equipment unavailable': 'आस-पास के उपकरण उपलब्ध नहीं हैं',
  'Popular rental equipment': 'लोकप्रिय किराये के उपकरण', 'Seasonal Farming': 'मौसमी खेती', 'Seasonal equipment picks': 'मौसम के लिए चुने उपकरण',
  'Loading equipment categories…': 'उपकरण श्रेणियाँ लोड हो रही हैं…', 'Loading categories…': 'श्रेणियाँ लोड हो रही हैं…',
  'Listening... Speak now': 'सुन रहे हैं... अब बोलें', 'Uploading photo…': 'तस्वीर अपलोड हो रही है…', 'Finding available equipment…': 'उपलब्ध उपकरण खोज रहे हैं…',
  'Search equipment and pages': 'उपकरण और पेज खोजें', 'Search business, owner, email or phone': 'व्यवसाय, मालिक, ईमेल या फ़ोन खोजें',
  'Enter a district, village, or city': 'ज़िला, गाँव या शहर दर्ज करें',
  'About Dharti Agri Rental': 'धरती एग्री रेंटल के बारे में', 'A straightforward path to finding equipment and getting a rental moving.': 'उपकरण खोजने और किराये की प्रक्रिया शुरू करने का आसान तरीका।',
  
  'Give equipment owners practical listing and management tools.': 'उपकरण मालिकों को लिस्टिंग और प्रबंधन के काम के औज़ार दें।',
  'Discover reliable farming equipment from the brands farmers know and trust.': 'किसानों के भरोसेमंद ब्रांड के कृषि उपकरण खोजें।',
  'Discover our approach': 'हमारा तरीका जानें', 'What we make easier': 'हम किन कामों को आसान बनाते हैं',
  'One platform, two ways to grow': 'एक प्लेटफ़ॉर्म, तरक्की के दो रास्ते', 'Made for both sides': 'दोनों पक्षों के लिए बना',
  'From a search to the field': 'खोज से खेत तक', 'More clarity from the first search to the final booking.': 'पहली खोज से आख़िरी बुकिंग तक ज़्यादा स्पष्टता।',
  'Why Choose Dharti Agri Rental?': 'धरती एग्री रेंटल क्यों चुनें?', 'Why Dharti Agri Rental': 'धरती एग्री रेंटल क्यों',
  'Why we are here': 'हम यहाँ क्यों हैं', 'Here when you need us': 'ज़रूरत के समय हम साथ हैं',
  'A straightforward path to finding equipment': 'उपकरण खोजने का आसान तरीका', 'How it works': 'यह कैसे काम करता है',
    
  'Our team is available for marketplace, equipment listing, payment, and account questions.': 'बाज़ार, उपकरण लिस्टिंग, भुगतान और खाते से जुड़े सवालों के लिए हमारी टीम उपलब्ध है।',
  'Reach us directly': 'सीधे हमसे संपर्क करें', 'Talk to our team': 'हमारी टीम से बात करें', 'Call us': 'हमें कॉल करें', 'Email support': 'ईमेल सहायता',
  'We’re easy to reach.': 'हमसे संपर्क करना आसान है।', 
  'Choose a season': 'मौसम चुनें', 'Choose an area to see nearby equipment': 'आस-पास के उपकरण देखने के लिए क्षेत्र चुनें',
  'North / Central': 'उत्तर / मध्य', 'East': 'पूर्व', 'South': 'दक्षिण', 'West': 'पश्चिम',
  'Popular Tools & Equipment': 'लोकप्रिय औज़ार और उपकरण', 'Popular equipment unavailable': 'लोकप्रिय उपकरण उपलब्ध नहीं हैं',
  'Popular listings could not be loaded. Please try again.': 'लोकप्रिय लिस्टिंग लोड नहीं हुईं। फिर कोशिश करें।',
  'Explore current equipment listings while booking history builds': 'बुकिंग इतिहास बनने तक उपलब्ध उपकरण लिस्टिंग देखें',
  'Explore current equipment listings while booking history builds.': 'बुकिंग इतिहास बनने तक उपलब्ध उपकरण लिस्टिंग देखें।',
  'Explore trusted agricultural equipment ranked by real booking activity.': 'असली बुकिंग के आधार पर लोकप्रिय कृषि उपकरण देखें।',
  'Popularity data will appear as rentals are completed': 'किराये पूरे होने पर लोकप्रियता की जानकारी दिखेगी',
  'Explore more machinery in the marketplace.': 'बाज़ार में और मशीनें देखें।', 'Browse Marketplace': 'बाज़ार देखें',
  'Browse all equipment': 'सभी उपकरण देखें', 'Browse the marketplace': 'बाज़ार देखें', 'Browse nearby marketplace': 'आस-पास का बाज़ार देखें',
  'Equipment available near you': 'आपके पास उपलब्ध उपकरण', 'No available listings found in this area': 'इस क्षेत्र में कोई उपलब्ध लिस्टिंग नहीं मिली',
  'Try a nearby district or browse all available equipment.': 'पास का ज़िला चुनें या सभी उपलब्ध उपकरण देखें।',
  
  'Swipe to explore more equipment': 'और उपकरण देखने के लिए स्वाइप करें', 'Seasonal equipment carousel': 'मौसमी उपकरण सूची',
  'Seasonal listings could not be loaded. Please try again.': 'मौसमी लिस्टिंग लोड नहीं हुईं। फिर कोशिश करें।',
  'Unable to load seasonal equipment.': 'मौसमी उपकरण लोड नहीं हुए।', 'No seasonal equipment available': 'कोई मौसमी उपकरण उपलब्ध नहीं',
  'Seasonal category listings are not available yet.': 'मौसमी श्रेणी की लिस्टिंग अभी उपलब्ध नहीं हैं।',
  'Loading available seasonal equipment…': 'उपलब्ध मौसमी उपकरण लोड हो रहे हैं…', 'Loading booking activity…': 'बुकिंग गतिविधि लोड हो रही है…',
  'Loading brands from current listings…': 'मौजूदा लिस्टिंग से ब्रांड लोड हो रहे हैं…', 
  'Equipment categories could not be loaded. Please try again later.': 'उपकरण श्रेणियाँ लोड नहीं हुईं। बाद में फिर कोशिश करें।',
  'Brand information could not be loaded.': 'ब्रांड की जानकारी लोड नहीं हुई।', 'Brand names will appear as rental partners publish equipment.': 'किराया पार्टनर उपकरण जोड़ेंगे तो ब्रांड के नाम दिखेंगे।',
  'No active rental owners with profiles are available.': 'प्रोफ़ाइल वाले सक्रिय किराया मालिक उपलब्ध नहीं हैं।',
  'No rental owners match these filters.': 'इन फ़िल्टर से मेल खाता किराया मालिक नहीं मिला।', 'No popular equipment yet': 'अभी लोकप्रिय उपकरण नहीं हैं',
  'No available': 'उपलब्ध नहीं', 'This owner has no equipment listings.': 'इस मालिक की कोई उपकरण लिस्टिंग नहीं है।',
  'Equipment listing not found.': 'उपकरण लिस्टिंग नहीं मिली।', 'No equipment photo available': 'उपकरण की तस्वीर उपलब्ध नहीं',
  'No equipment schedules': 'कोई उपकरण शेड्यूल नहीं', 'No schedule or status times are available for this booking.': 'इस बुकिंग का शेड्यूल या स्थिति समय उपलब्ध नहीं है।',
  'No return deadline is available for this booking.': 'इस बुकिंग की वापसी की अंतिम तारीख उपलब्ध नहीं है।',
  'Track this booking by its planned dates and recorded status times.': 'इस बुकिंग की नियोजित तारीखें और दर्ज स्थिति समय देखें।',
  'Track': 'ट्रैक करें', 'Track this booking': 'इस बुकिंग को ट्रैक करें', 'View schedule': 'शेड्यूल देखें',
  'View booked and maintenance dates': 'बुकिंग और रखरखाव की तारीखें देखें', 'View timeline': 'समयरेखा देखें', 'Open map': 'मैप खोलें',
  'Open map location': 'मैप में जगह खोलें', 'Availability calendar · next 60 days': 'उपलब्धता कैलेंडर · अगले 60 दिन',
  'Booking and maintenance availability is calculated automatically.': 'बुकिंग और रखरखाव की उपलब्धता अपने आप तय होती है।',
  'Atomic double-booking prevention enabled': 'एक ही समय की दोहरी बुकिंग रोकी जाती है', 'Checking selected dates…': 'चुनी तारीखें जाँची जा रही हैं…',
  'Could not check the selected dates. Booking will be rechecked when submitted.': 'चुनी तारीखें जाँची नहीं जा सकीं। जमा करने पर बुकिंग फिर जाँची जाएगी।',
   'Could not load equipment schedules. Check the connection and retry.': 'उपकरण शेड्यूल लोड नहीं हुए। कनेक्शन जाँचकर फिर कोशिश करें।',
  'No maintenance records': 'रखरखाव रिकॉर्ड नहीं हैं', 'No fuel logs recorded.': 'ईंधन रिकॉर्ड दर्ज नहीं हैं।', 'No spare parts recorded.': 'स्पेयर पार्ट्स दर्ज नहीं हैं।',
  'No subsidy claims recorded.': 'सब्सिडी दावा दर्ज नहीं है।', 'No coupons created yet.': 'अभी कोई कूपन नहीं बनाया गया।', 'No operators added': 'कोई ऑपरेटर नहीं जोड़ा गया',
    
  'Booking': 'बुकिंग', 'Booking #': 'बुकिंग नंबर', 'Upcoming booking': 'आने वाली बुकिंग', 'Booked:': 'बुक हुआ:', 'Booked until': 'इस समय तक बुक',
  'Bookings due': 'देय बुकिंग', 'Incoming Bookings': 'आने वाली बुकिंग', 'Completed Rentals': 'पूरे हुए किराये', 'Active Rentals': 'चालू किराये',
  'Active Trips & Equipment Schedule': 'चालू यात्राएँ और उपकरण शेड्यूल', 'Platform Bookings': 'प्लेटफ़ॉर्म बुकिंग', 'Bookings by status': 'स्थिति के अनुसार बुकिंग',
  'Bookings by state and district': 'राज्य और ज़िले के अनुसार बुकिंग', 'Payment attempts by status': 'स्थिति के अनुसार भुगतान प्रयास',
  'Top owners by gross paid volume': 'कुल भुगतान के अनुसार प्रमुख मालिक', 'Registered Farmers': 'रजिस्टर्ड किसान', 'Verifications': 'सत्यापन',
  'Rental Owners Management': 'किराया मालिक प्रबंधन', 'Platform Reports': 'प्लेटफ़ॉर्म रिपोर्ट', 'Platform Payments': 'प्लेटफ़ॉर्म भुगतान',
  'Platform Commission': 'प्लेटफ़ॉर्म कमीशन', 'Configured platform commission': 'सेट किया प्लेटफ़ॉर्म कमीशन', 'Global Equipment Categories': 'सभी उपकरण श्रेणियाँ',
  'Platform Coupon Management': 'प्लेटफ़ॉर्म कूपन प्रबंधन', 'Platform Operators': 'प्लेटफ़ॉर्म ऑपरेटर', 'Account Settings': 'खाता सेटिंग्स',
  'Account Status': 'खाते की स्थिति',  'Keep current status': 'मौजूदा स्थिति रखें',
  'Protected by JWT & role-based access control': 'JWT और भूमिका-आधारित सुरक्षा से सुरक्षित',
  'Location access is optional. You can search by district or village instead.': 'जगह की अनुमति देना वैकल्पिक है। आप ज़िले या गाँव से भी खोज सकते हैं।',
   'Could not load owner details. Please retry.': 'मालिक का विवरण लोड नहीं हुआ। फिर कोशिश करें।',
  'Could not load rental owners.': 'किराया मालिक लोड नहीं हुए।', 'Could not load rental owners. Please retry.': 'किराया मालिक लोड नहीं हुए। फिर कोशिश करें।',
  'Could not load support tickets. Please retry.': 'सहायता अनुरोध लोड नहीं हुए। फिर कोशिश करें।', 'Could not load this ticket. It may have been removed or you may not have access.': 'यह अनुरोध लोड नहीं हुआ। शायद इसे हटाया गया है या आपको अनुमति नहीं है।',
  'Could not load your profile. Your saved details are not available yet.': 'आपकी प्रोफ़ाइल लोड नहीं हुई। सेव की जानकारी अभी उपलब्ध नहीं है।',
  'Could not load your registered location.': 'रजिस्टर्ड जगह लोड नहीं हुई।', 'Could not reach the Dharti API. Check your connection and API URL, then retry.': 'धरती API तक पहुँचा नहीं जा सका। कनेक्शन और API URL जाँचकर फिर कोशिश करें।',
  'DHARTI AI is not configured or is temporarily rate-limited.': 'धरती AI सेट नहीं है या कुछ समय के लिए अनुरोध सीमा पूरी हो गई है।',
  'The AI provider is temporarily unavailable. Please retry in a moment.': 'AI सेवा अभी उपलब्ध नहीं है। थोड़ी देर बाद फिर कोशिश करें।',
  'DHARTI AI could not reply. Please try again.': 'धरती AI जवाब नहीं दे सका। फिर कोशिश करें।', 'DHARTI AI chat': 'धरती AI चैट',
  'Ask DHARTI AI…': 'धरती AI से पूछें…', 'Message DHARTI AI': 'धरती AI को संदेश भेजें', 'DHARTI AI is typing…': 'धरती AI लिख रहा है…',
  'Online assistant ·': 'ऑनलाइन सहायक ·', 'Namaste! I can explain Dharti, search live equipment, and help with your account. Every change or booking is shown for your confirmation before it is saved.': 'नमस्ते! मैं धरती के बारे में बता सकता हूँ, उपलब्ध उपकरण खोज सकता हूँ और खाते में मदद कर सकता हूँ। हर बदलाव या बुकिंग सेव करने से पहले आपकी पुष्टि के लिए दिखाई जाएगी।',
  'Use': 'इस्तेमाल करें',   'Saving…': 'सेव हो रहा है…',  'Confirmed': 'पुष्टि हुई',
  'Cancelled; no changes were made.': 'रद्द किया गया; कोई बदलाव नहीं हुआ।', 'The action could not be completed. Review the details and try again.': 'काम पूरा नहीं हुआ। विवरण जाँचकर फिर कोशिश करें।',
  
  'Moderation action completed and recorded.': 'समीक्षा का काम पूरा करके दर्ज कर दिया गया।', 
  'Confirm and save': 'पुष्टि करके सेव करें', 'Confirm and save listing': 'लिस्टिंग की पुष्टि करके सेव करें', 'Confirm and create listing': 'पुष्टि करके लिस्टिंग बनाएँ',
  'Confirm temporary booking hold': 'अस्थायी बुकिंग रोक की पुष्टि करें', 'Confirm moderation action': 'समीक्षा कार्रवाई की पुष्टि करें',
  'Review exact details': 'पूरे विवरण की समीक्षा करें', 'Cancelled': 'रद्द', 'Failed': 'विफल', 'Updated': 'अपडेट हुआ', 'Joined': 'जुड़े',
  'Search Results': 'खोज के नतीजे', 'Search results': 'खोज के नतीजे', 'Search this area': 'इस क्षेत्र में खोजें', 'Clear area': 'क्षेत्र हटाएँ',
  'Clear answers for every booking.': 'हर बुकिंग के जवाब साफ़ रखें।', 'Clear search': 'खोज साफ़ करें', 'Search categories': 'श्रेणियाँ खोजें', 'Search category names': 'श्रेणी के नाम खोजें',
  'Search all equipment for “': 'सभी उपकरण खोजें: “', 'Search tractor, harvester, equipment...': 'ट्रैक्टर, हार्वेस्टर, उपकरण खोजें...',
  'Brands': 'ब्रांड', 'Brand': 'ब्रांड', 'Brand name': 'ब्रांड का नाम', 'Brands in current listings': 'मौजूदा लिस्टिंग के ब्रांड',
  'Category': 'श्रेणी', 'Category name': 'श्रेणी का नाम', 'Category IDs (comma separated)': 'श्रेणी ID (कॉमा से अलग करें)',
  'Category restrictions': 'श्रेणी की पाबंदियाँ', 'Equipment restrictions': 'उपकरण की पाबंदियाँ', 'Equipment IDs (comma separated)': 'उपकरण ID (कॉमा से अलग करें)',
  'Equipment title / name': 'उपकरण का शीर्षक / नाम', 'Equipment ID:': 'उपकरण ID:', 'ID:': 'ID:', 'SKU': 'SKU', 'Model': 'मॉडल', 
  'Pricing unit': 'किराया इकाई', 'Power / Capacity': 'पावर / क्षमता', 'Power / capacity': 'पावर / क्षमता', 'e.g. 10 HP': 'जैसे 10 HP', 'e.g. 10 HP Water Pump': 'जैसे 10 HP पानी का पंप',
  'Diesel Included': 'डीज़ल शामिल', 'Operator included': 'ऑपरेटर शामिल', 'Delivery available': 'डिलीवरी उपलब्ध', 'Delivery charge': 'डिलीवरी शुल्क',
  'Delivery Available (': 'डिलीवरी उपलब्ध (', 'Request delivery to field (+': 'खेत तक डिलीवरी माँगें (+', 'Service areas:': 'सेवा क्षेत्र:', 'Service radius:': 'सेवा का दायरा:',
  'Qty': 'मात्रा', 'Quantity (': 'मात्रा (', 'physical units currently available': 'भौतिक इकाइयाँ अभी उपलब्ध', 'physical units •': 'भौतिक इकाइयाँ •',
  'per hour': 'प्रति घंटा', 'per acre': 'प्रति एकड़', 'per day': 'प्रतिदिन', 'per week': 'प्रति सप्ताह', 'each': 'प्रत्येक',
   'Subsidy claim status': 'सब्सिडी दावे की स्थिति',  'Maximum discount': 'अधिकतम छूट',
  'Discount %': 'छूट %', 'Discount percentage': 'छूट प्रतिशत', 'Offer percentage': 'ऑफ़र प्रतिशत', 'Max discount (₹, optional)': 'अधिकतम छूट (₹, वैकल्पिक)',
  'Minimum booking amount': 'न्यूनतम बुकिंग राशि', 'Minimum booking (₹)': 'न्यूनतम बुकिंग (₹)', 'Minimum eligible rental: ₹': 'न्यूनतम योग्य किराया: ₹',
  'Valid from': 'से लागू', 'Valid until': 'तक मान्य', 'Expiry date': 'समाप्ति तारीख', 'Coupon code': 'कूपन कोड', 'Copy Coupon Code': 'कूपन कोड कॉपी करें',
   'Eligible equipment:': 'योग्य उपकरण:',  'Coupon (': 'कूपन (',
  'Tax registration': 'कर पंजीकरण', 'GST registered business': 'GST पंजीकृत व्यवसाय', 'GST registered:': 'GST पंजीकृत:', 'PAN:': 'PAN:',
  'Final pricing is computed on the backend. Agricultural farming hire GST defaults to 0%.': 'अंतिम किराया बैकएंड पर तय होता है। कृषि किराये पर GST डिफ़ॉल्ट रूप से 0% है।',
  'Payout preference': 'भुगतान प्राथमिकता', 'Bank account': 'बैंक खाता', 'Saved account numbers are encrypted and only the masked value is displayed.': 'सेव किए बैंक नंबर एन्क्रिप्ट होते हैं और केवल छिपा हुआ नंबर दिखता है।',
  'Change Password': 'पासवर्ड बदलें', 'Change profile picture': 'प्रोफ़ाइल तस्वीर बदलें', 'Close change password dialog': 'पासवर्ड बदलने का डायलॉग बंद करें',
  'Close profile editor': 'प्रोफ़ाइल संपादक बंद करें', 'Complete profile in another tab': 'दूसरे टैब में प्रोफ़ाइल पूरी करें', 'Preferred Language': 'पसंदीदा भाषा',
    
  'Could not access location. Check your browser permission and try again.': 'जगह नहीं मिल सकी। ब्राउज़र अनुमति जाँचकर फिर कोशिश करें।',
   'Approximately': 'लगभग', 'km away': 'किमी दूर', 'km': 'किमी',
   'Start': 'शुरू करें', 'Start Trip': 'यात्रा शुरू करें', 'Arrived / Start Work': 'पहुँचे / काम शुरू करें',
  'Dispatch': 'भेजें', 'Mark Ready': 'तैयार चिह्नित करें',  'Pause': 'रोकें', 'Unpause': 'फिर शुरू करें',
  'Reassign to': 'इन्हें फिर सौंपें', 'Assign Operator': 'ऑपरेटर सौंपें', 'Operator Name': 'ऑपरेटर का नाम', 'Experience (years)': 'अनुभव (वर्ष)',
  'Wage per hour (₹)': 'प्रति घंटे मज़दूरी (₹)', 'License Number (optional)': 'लाइसेंस नंबर (वैकल्पिक)', 'Operator Assignments': 'ऑपरेटर असाइनमेंट',
  'Operator work record': 'ऑपरेटर का काम रिकॉर्ड', 'Area:': 'क्षेत्रफल:', 'Start:': 'शुरुआत:', 'Expected:': 'अपेक्षित:', 'Expected return:': 'अपेक्षित वापसी:',
  'Meter:': 'मीटर:',  'Request queue position:': 'कतार में स्थान:', '• Farmer:': '• किसान:', '• Owner:': '• मालिक:', '• Phone:': '• फ़ोन:',
  'Fuel & Expenses': 'ईंधन और खर्च', 'Fuel Entries': 'ईंधन प्रविष्टियाँ', 'Other Expenses': 'अन्य खर्च', 'Costs': 'लागत', 'Income': 'आय', 'Net': 'शुद्ध', 'Owner net': 'मालिक की शुद्ध आय',
  'Owner Earnings': 'मालिक की कमाई', 'Earnings & Payouts': 'कमाई और भुगतान', 'Payout': 'भुगतान', 'Pending Payout': 'बाकी भुगतान', 'Refunds / Pending': 'रिफ़ंड / लंबित',
  'Priority': 'प्राथमिकता', 'Internal note (visible only to support staff)': 'आंतरिक नोट (केवल सहायता टीम को दिखेगा)', 'Related booking ID': 'संबंधित बुकिंग ID',
  'Related payment ID': 'संबंधित भुगतान ID', 'Ticket ID or subject': 'अनुरोध ID या विषय', 
  'Set': 'सेट करें', 'Generate': 'बनाएँ', 'Delete only if unused': 'केवल इस्तेमाल न होने पर हटाएँ', 'Remove saved equipment photo': 'सेव की उपकरण तस्वीर हटाएँ',
  'JPEG, PNG or WebP; maximum 5 MB each. Existing photos remain until removed.': 'JPEG, PNG या WebP; हर फ़ाइल अधिकतम 5 MB। हटाने तक मौजूदा तस्वीरें रहेंगी।',
  'Add equipment photos (': 'उपकरण की तस्वीरें जोड़ें (', '(up to 3 files, 8 MB each; images or PDF)': '(अधिकतम 3 फ़ाइलें, हर एक 8 MB; तस्वीर या PDF)',
  'Attachments': 'अटैचमेंट',  'Agricultural equipment in a field': 'खेत में कृषि उपकरण',
  'Agricultural machinery working in a field': 'खेत में काम करती कृषि मशीन', 'Tractors and a harvester working in a green field at sunrise': 'सूर्योदय में हरे खेत पर ट्रैक्टर और हार्वेस्टर',
   'Could not securely end your session. Check your connection and try again.': 'सत्र सुरक्षित रूप से बंद नहीं हुआ। कनेक्शन जाँचकर फिर कोशिश करें।',
   
};

const DICTIONARIES = { en: {}, hi: HI };
const LanguageContext = createContext(null);

function readLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readLanguage);
  const textNodes = useRef(new WeakMap());
  const attributes = useRef(new WeakMap());

  const setLanguage = useCallback((nextLanguage) => {
    const next = nextLanguage === 'hi' ? 'hi' : 'en';
    setLanguageState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Storage can be disabled. */ }
  }, []);

  const translate = useCallback((value) => {
    if (language === 'en') return value;
    const leading = value.match(/^\s*/)?.[0] || '';
    const trailing = value.match(/\s*$/)?.[0] || '';
    const core = value.slice(leading.length, value.length - trailing.length);
    return `${leading}${HI[core] || core}${trailing}`;
  }, [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    const skip = (element) => element.closest('script,style,code,pre,[translate="no"],[data-no-translate]');
    const translateText = (node) => {
      if (!node.nodeValue?.trim() || skip(node.parentElement)) return;
      const old = textNodes.current.get(node);
      const current = node.nodeValue;
      const original = old && current === old.translated ? old.original : current;
      const next = translate(original);
      textNodes.current.set(node, { original, translated: next });
      if (next !== current) node.nodeValue = next;
    };
    const translateAttributes = (element) => {
      if (skip(element)) return;
      const old = attributes.current.get(element) || {};
      for (const name of ['placeholder', 'aria-label', 'title']) {
        if (!element.hasAttribute(name)) continue;
        const current = element.getAttribute(name);
        const previous = old[name];
        const original = previous && current === previous.translated ? previous.original : current;
        const next = translate(original);
        old[name] = { original, translated: next };
        if (next !== current) element.setAttribute(name, next);
      }
      attributes.current.set(element, old);
    };
    const scan = (root) => {
      if (root.nodeType === Node.TEXT_NODE) translateText(root);
      else if (root.nodeType === Node.ELEMENT_NODE) {
        translateAttributes(root);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let node;
        while ((node = walker.nextNode())) {
          if (node.nodeType === Node.TEXT_NODE) translateText(node);
          else translateAttributes(node);
        }
      }
    };
    scan(document.body);
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        if (record.type === 'characterData') translateText(record.target);
        if (record.type === 'attributes') translateAttributes(record.target);
        record.addedNodes?.forEach(scan);
      });
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
    return () => observer.disconnect();
  }, [language, translate]);

  const value = useMemo(() => ({ language, setLanguage, translate, languages: DICTIONARIES }), [language, setLanguage, translate]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}
