const validator = require("validator");

const validate = (data) => {
    const mandatoryField = ['firstName', "emailId", 'password'];

    const isAllowed = mandatoryField.every((k) => typeof data[k] === 'string' && data[k].trim() !== '');
    if (!isAllowed)
        throw new Error("Some fields are missing");

    if (data.firstName.trim().length < 3 || data.firstName.trim().length > 20)
        throw new Error("First name must be 3 to 20 characters");

    if (!validator.isEmail(data.emailId))
        throw new Error("Invalid Email");

    if (!validator.isStrongPassword(data.password))
        throw new Error("Weak password: use 8+ characters with upper and lower case letters, a number and a symbol");
};

module.exports = validate;
