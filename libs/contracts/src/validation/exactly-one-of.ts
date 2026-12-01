import { registerDecorator, type ValidationArguments } from 'class-validator';
import { isPresent } from './at-least-one-of';

/**
 * Class-level rule: exactly one of `properties` must have a non-blank value.
 * Same virtual-property technique as `AtLeastOneOf` (see there).
 */
export function ExactlyOneOf(
  properties: readonly string[],
  virtualProperty = 'identifier',
): ClassDecorator {
  return (target) => {
    registerDecorator({
      name: 'exactlyOneOf',
      target,
      propertyName: virtualProperty,
      constraints: [properties],
      options: { message: `exactly one of ${properties.join(', ')} is required` },
      validator: {
        validate: (_value: unknown, args: ValidationArguments) => {
          const object = args.object as Record<string, unknown>;
          return properties.filter((property) => isPresent(object[property])).length === 1;
        },
      },
    });
  };
}
