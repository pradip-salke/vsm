-- "Kindly call, urgent" checkbox on the For Recruiters enquiry form.
ALTER TABLE `enquiries`
  ADD COLUMN `urgentCall` BOOLEAN NOT NULL DEFAULT false;
