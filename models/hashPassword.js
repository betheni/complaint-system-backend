import bcrypt from 'bcryptjs';

const password = 'slt123456';

const hashPassword = async () => {
  const saltRounds = 10;
  const hashed = await bcrypt.hash(password, saltRounds);
  console.log(hashed);
};

hashPassword();